import { useState, useRef } from 'react';

function isSafariOrApple(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (typeof navigator.platform === 'string' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
    return isSafari || isIOS;
}

/** Détecte le format audio supporté par MediaRecorder (Safari = mp4, Chrome = webm) */
export function getSupportedMimeType(): string {
    if (typeof MediaRecorder === 'undefined') return '';

    // Sur Safari et iOS, le lecteur audio natif d'Apple (AVFoundation) ne peut pas
    // lire de manière fiable les Blob URLs au format WebM. Il est indispensable de
    // prioriser audio/mp4 et audio/aac sur Safari/WebKit.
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

export const useShadowingRecorder = (
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void,
    t: (key: string) => string
) => {
    const [isRecordingShadow, setIsRecordingShadow] = useState(false);
    const [shadowAudioSrc, setShadowAudioSrc] = useState<string | null>(null);
    const shadowChunks = useRef<BlobPart[]>([]);
    const shadowRecorder = useRef<MediaRecorder | null>(null);

    const startShadowRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mimeType = getSupportedMimeType();
            shadowRecorder.current = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
            shadowChunks.current = [];

            shadowRecorder.current.ondataavailable = (e) => {
                if (e.data.size > 0) shadowChunks.current.push(e.data);
            };

            shadowRecorder.current.onstop = () => {
                const recordedType = shadowRecorder.current?.mimeType || mimeType || (isSafariOrApple() ? 'audio/mp4' : 'audio/webm');
                const cleanType = recordedType.split(';')[0] || recordedType;
                const blob = new Blob(shadowChunks.current, { type: cleanType });
                const url = URL.createObjectURL(blob);
                setShadowAudioSrc(url);
                stream.getTracks().forEach(track => track.stop());
            };

            shadowRecorder.current.start();
            setIsRecordingShadow(true);
        } catch (err) {
            console.error('Micro access denied', err);
            showToast(t('lab.errors.micDenied') || 'Accès microphone refusé', 'error');
        }
    };

    const stopShadowRecording = () => {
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
    };
};
