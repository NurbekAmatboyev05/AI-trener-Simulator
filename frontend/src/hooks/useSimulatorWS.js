import { useRef, useCallback, useEffect } from "react";

const MSG_AUDIO   = 0x01;
const MSG_VIDEO   = 0x02;
const MSG_CONTROL = 0x03;
const TEXT_ENCODER = new TextEncoder();

export function useSimulatorWS({ sessionId, onMessage, onOpen, onClose }) {
  const wsRef    = useRef(null);
  const reconnectTimer = useRef(null);

  // Callbacks stored in refs so changing them never triggers a reconnect
  const onMessageRef = useRef(onMessage);
  const onOpenRef    = useRef(onOpen);
  const onCloseRef   = useRef(onClose);
  useEffect(() => { onMessageRef.current = onMessage; }, [onMessage]);
  useEffect(() => { onOpenRef.current    = onOpen;    }, [onOpen]);
  useEffect(() => { onCloseRef.current   = onClose;   }, [onClose]);

  // connect defined inside useEffect so React 19 Strict Mode
  // cleanup (cancelled=true) prevents ghost reconnects
  useEffect(() => {
    let cancelled = false;

    function connect() {
      if (cancelled) return;
      const url = `ws://localhost:8001/ws/simulator/${sessionId}`;
      const ws = new WebSocket(url);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen  = () => onOpenRef.current?.();
      ws.onclose = () => {
        if (cancelled) return;           // Strict Mode unmount — skip
        onCloseRef.current?.();
        reconnectTimer.current = setTimeout(connect, 3000);
      };
      ws.onerror = (e) => console.error("[WS]", e);
      ws.onmessage = (ev) => {
        if (typeof ev.data === "string") {
          try { onMessageRef.current?.(JSON.parse(ev.data)); } catch {}
        }
      };
    }

    connect();

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;    // prevent onclose firing during cleanup
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [sessionId]);

  const sendBinaryFrame = useCallback((typeCode, bytes) => {
    const ws = wsRef.current;
    if (ws?.readyState !== WebSocket.OPEN) return;
    const buf = new Uint8Array(bytes.byteLength + 1);
    buf[0] = typeCode;
    buf.set(new Uint8Array(bytes), 1);
    ws.send(buf.buffer);
  }, []);

  const sendAudio   = useCallback((chunk)     => sendBinaryFrame(MSG_AUDIO, chunk),     [sendBinaryFrame]);
  const sendVideo   = useCallback((jpegBytes) => sendBinaryFrame(MSG_VIDEO, jpegBytes), [sendBinaryFrame]);

  const sendControl = useCallback((action, extra = {}) => {
    const ws = wsRef.current;
    if (ws?.readyState !== WebSocket.OPEN) return;
    const enc = TEXT_ENCODER.encode(JSON.stringify({ action, ...extra }));
    const buf = new Uint8Array(enc.byteLength + 1);
    buf[0] = MSG_CONTROL;
    buf.set(enc, 1);
    ws.send(buf.buffer);
  }, []);

  return { sendAudio, sendVideo, sendControl };
}
