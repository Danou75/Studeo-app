import { useState, useRef, useCallback, useEffect } from 'react';

export function isSafariOrApple(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent;
    const isIOS =
        /iPad|iPhone|iPod/.test(ua) ||
        (typeof navigator.platform === 'string' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
    return isSafari || isIOS;
}

/** Détecte le format audio supporté par MediaRecorder (Safari = mp4, Chrome = webm) */
export function getSupportedMimeType(): string {
    if (typeof MediaRecorder === 'undefined') return '';

    const candidates = isSafariOrApple()
        ? [
            'audio/mp4',
            'audio/aac',
            'audio/webm;codecs=opus',
            'audio/webm',
            '',
        ]
        : [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/ogg;codecs=opus',
            'audio/mp4',
            'audio/aac',
            '',
        ];

    for (const type of candidates) {
        if (!type || MediaRecorder.isTypeSupported(type)) return type;
    }
    return '';
}

/** Encode des chunks PCM Float32 mono en Blob WAV 16-bit */
export function encodeWavBlob(chunks: Float32Array[], sampleRate: number): Blob {
    const totalLength = chunks.reduce((acc, c) => acc + c.length, 0);
    const buffer = new ArrayBuffer(44 + totalLength * 2);
    const view = new DataView(buffer);

    const writeString = (offset: number, str: string) => {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset + i, str.charCodeAt(i));
        }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + totalLength * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true);  // PCM format
    view.setUint16(22, 1, true);  // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // byte rate
    view.setUint16(32, 2, true);  // block align
    view.setUint16(34, 16, true); // bits per sample
    writeString(36, 'data');
    view.setUint32(40, totalLength * 2, true);

    let offset = 44;
    for (const chunk of chunks) {
        for (let i = 0; i < chunk.length; i++) {
            const sample = Math.max(-1, Math.min(1, chunk[i]));
            view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
            offset += 2;
        }
    }

    return new Blob([buffer], { type: 'audio/wav' });
}

async function acquireAudioStream(preferRawAudio: boolean): Promise<MediaStream> {
    if (preferRawAudio) {
        try {
            return await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                },
            });
        } catch {
            // Fallback si le matériel ou navigateur refuse les contraintes explicites
        }
    }
    return navigator.mediaDevices.getUserMedia({ audio: true });
}

export const useShadowingRecorder = (
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void,
    t: (key: string) => string,
    onRecordingBlob?: (blob: Blob | null) => void,
) => {
    const [isRecordingShadow, setIsRecordingShadow] = useState(false);
    const [shadowAudioSrc, setShadowAudioSrc] = useState<string | null>(null);

    const onRecordingBlobRef = useRef(onRecordingBlob);
    onRecordingBlobRef.current = onRecordingBlob;
    const unmountedRef = useRef(false);
    const abortingRef = useRef(false);

    // MediaRecorder refs (Chrome / Firefox / fallback)
    const shadowChunks = useRef<BlobPart[]>([]);
    const shadowRecorder = useRef<MediaRecorder | null>(null);

    // Stream & Web Audio refs (Safari / Apple)
    const activeStreamRef = useRef<MediaStream | null>(null);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
    const silentGainNodeRef = useRef<GainNode | null>(null);
    const pcmChunksRef = useRef<Float32Array[]>([]);
    const isWebAudioRecordingRef = useRef(false);

    const stopStreamTracks = useCallback(() => {
        if (activeStreamRef.current) {
            activeStreamRef.current.getTracks().forEach((track) => track.stop());
            activeStreamRef.current = null;
        }
    }, []);

    const teardownWebAudioNodes = useCallback(() => {
        isWebAudioRecordingRef.current = false;
        if (processorNodeRef.current) {
            processorNodeRef.current.onaudioprocess = null;
            try { processorNodeRef.current.disconnect(); } catch { /* noop */ }
            processorNodeRef.current = null;
        }
        if (sourceNodeRef.current) {
            try { sourceNodeRef.current.disconnect(); } catch { /* noop */ }
            sourceNodeRef.current = null;
        }
        if (silentGainNodeRef.current) {
            try { silentGainNodeRef.current.disconnect(); } catch { /* noop */ }
            silentGainNodeRef.current = null;
        }
    }, []);

    const getOrCreateAudioContext = useCallback(async (): Promise<AudioContext | null> => {
        if (typeof window === 'undefined') return null;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;

        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
            audioCtxRef.current = new AudioCtx();
        }
        // Sur WebKit/Safari, state peut être 'suspended' ou 'interrupted'
        if (audioCtxRef.current.state !== 'running') {
            try {
                await audioCtxRef.current.resume();
            } catch (e) {
                console.warn('[useShadowingRecorder] AudioContext resume failed:', e);
            }
        }
        return audioCtxRef.current;
    }, []);

    /** Débloque uniquement AudioContext sur geste utilisateur sans laisser le micro ouvert pendant speechSynthesis */
    const prepareMicrophone = useCallback(async () => {
        if (!isSafariOrApple()) return;
        try {
            await getOrCreateAudioContext();
        } catch (err) {
            console.warn('[useShadowingRecorder] prepareMicrophone failed:', err);
        }
    }, [getOrCreateAudioContext]);

    const releaseMicrophone = useCallback(() => {
        abortingRef.current = true;
        teardownWebAudioNodes();
        pcmChunksRef.current = [];
        shadowChunks.current = [];
        if (shadowRecorder.current && shadowRecorder.current.state === 'recording') {
            try { shadowRecorder.current.stop(); } catch { /* noop */ }
        }
        stopStreamTracks();
        setIsRecordingShadow(false);
    }, [stopStreamTracks, teardownWebAudioNodes]);

    useEffect(() => {
        unmountedRef.current = false;
        return () => {
            unmountedRef.current = true;
            abortingRef.current = true;
            teardownWebAudioNodes();
            pcmChunksRef.current = [];
            shadowChunks.current = [];
            if (shadowRecorder.current && shadowRecorder.current.state === 'recording') {
                try { shadowRecorder.current.stop(); } catch { /* noop */ }
            }
            stopStreamTracks();
            if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
                audioCtxRef.current.close().catch(() => {});
                audioCtxRef.current = null;
            }
        };
    }, [stopStreamTracks, teardownWebAudioNodes]);

    const startShadowRecording = async () => {
        abortingRef.current = false;
        const useSafariWav = isSafariOrApple();

        try {
            // Toujours ouvrir un flux frais après speechSynthesis pour éviter les pistes mises en sourdine par WebKit
            stopStreamTracks();
            const stream = await acquireAudioStream(useSafariWav);
            activeStreamRef.current = stream;

            const track = stream.getAudioTracks()[0];
            if (track) {
                console.info('[ShadowingRecorder] start', {
                    mode: useSafariWav ? 'safari-wav' : 'mediarecorder',
                    label: track.label,
                    readyState: track.readyState,
                    muted: track.muted,
                    enabled: track.enabled,
                });
            }

            if (useSafariWav) {
                const ctx = await getOrCreateAudioContext();
                if (ctx) {
                    teardownWebAudioNodes();
                    pcmChunksRef.current = [];

                    const source = ctx.createMediaStreamSource(stream);
                    const processor = ctx.createScriptProcessor(4096, 1, 1);
                    const silentGain = ctx.createGain();
                    silentGain.gain.value = 0;

                    processor.onaudioprocess = (event: AudioProcessingEvent) => {
                        if (!isWebAudioRecordingRef.current) return;
                        const input = event.inputBuffer.getChannelData(0);
                        pcmChunksRef.current.push(new Float32Array(input));
                    };

                    source.connect(processor);
                    processor.connect(silentGain);
                    silentGain.connect(ctx.destination);

                    sourceNodeRef.current = source;
                    processorNodeRef.current = processor;
                    silentGainNodeRef.current = silentGain;
                    isWebAudioRecordingRef.current = true;
                    setIsRecordingShadow(true);
                    return;
                }
            }

            const mimeType = getSupportedMimeType();
            shadowRecorder.current = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
            shadowChunks.current = [];

            shadowRecorder.current.ondataavailable = (e) => {
                if (e.data.size > 0) shadowChunks.current.push(e.data);
            };

            shadowRecorder.current.onstop = () => {
                stopStreamTracks();
                if (abortingRef.current || unmountedRef.current) {
                    shadowChunks.current = [];
                    return;
                }
                const recordedType = shadowRecorder.current?.mimeType || mimeType || (useSafariWav ? 'audio/mp4' : 'audio/webm');
                const cleanType = recordedType.split(';')[0] || recordedType;
                const blob = new Blob(shadowChunks.current, { type: cleanType });
                onRecordingBlobRef.current?.(blob);
                const url = URL.createObjectURL(blob);
                setShadowAudioSrc(url);
            };

            shadowRecorder.current.start();
            setIsRecordingShadow(true);
        } catch (err) {
            console.error('Micro access denied', err);
            showToast(t('lab.errors.micDenied') || 'Accès microphone refusé', 'error');
        }
    };

    const stopShadowRecording = () => {
        if (isWebAudioRecordingRef.current) {
            const ctxState = audioCtxRef.current?.state;
            const sampleRate = audioCtxRef.current?.sampleRate || 44100;
            const chunks = pcmChunksRef.current;
            pcmChunksRef.current = [];
            teardownWebAudioNodes();
            stopStreamTracks();
            setIsRecordingShadow(false);

            let maxAmp = 0;
            for (const chunk of chunks) {
                for (let i = 0; i < chunk.length; i++) {
                    const a = Math.abs(chunk[i]);
                    if (a > maxAmp) maxAmp = a;
                }
            }

            const blob = encodeWavBlob(chunks, sampleRate);
            console.info('[ShadowingRecorder] stop (safari-wav)', {
                ctxState,
                sampleRate,
                chunkCount: chunks.length,
                maxAmp: Number(maxAmp.toFixed(5)),
                blobSize: blob.size,
                blobType: blob.type,
            });

            if (chunks.length === 0 || maxAmp <= 1e-5) {
                showToast('Aucun signal micro capté sur Safari (vérifiez le micro dans Réglages > Son).', 'info');
            }

            onRecordingBlobRef.current?.(blob);
            const url = URL.createObjectURL(blob);
            // Différer après le batch React courant pour éviter qu'un setShadowAudioSrc(null)
            // appelé immédiatement après (ex: goNext()) n'écrase la nouvelle URL.
            setTimeout(() => {
                if (!unmountedRef.current) {
                    setShadowAudioSrc(url);
                } else {
                    URL.revokeObjectURL(url);
                }
            }, 0);
            return;
        }

        if (shadowRecorder.current && shadowRecorder.current.state === 'recording') {
            shadowRecorder.current.stop();
            setIsRecordingShadow(false);
        }
    };

    return {
        isRecordingShadow,
        shadowAudioSrc,
        setShadowAudioSrc,
        startShadowRecording,
        stopShadowRecording,
        prepareMicrophone,
        releaseMicrophone,
    };
};
