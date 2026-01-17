import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  TextInput,
  ActivityIndicator,
} from "react-native";

import * as Clipboard from "expo-clipboard";
import { CameraView, useCameraPermissions } from "expo-camera";

/* ================= CONFIG ================= */

const SERVER_URL = "wss://abracadabra-0n55.onrender.com";
const DEVICE_ID = `mobile-${Math.random().toString(36).slice(2, 10)}`;
const PLATFORM = "android";

/* ================= APP ================= */

export default function App() {
  const wsRef = useRef(null);
  const mountedRef = useRef(true);

  const lastTimestampRef = useRef(0);
  const lastTextRef = useRef("");
  const lastSourceRef = useRef(null);
  const hasEverConnectedRef = useRef(false);

  const [pairCode, setPairCode] = useState("");
  const [connected, setConnected] = useState(false);
  const [paired, setPaired] = useState(false);
  const [status, setStatus] = useState("Disconnected");
  const [clipboardText, setClipboardText] = useState("");
  const [history, setHistory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [showLogs, setShowLogs] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [pairingInProgress, setPairingInProgress] = useState(false);
  const [scanning, setScanning] = useState(false);

  const [permission, requestPermission] = useCameraPermissions();
  const theme = darkMode ? dark : light;

  /* ================= LOG ================= */

  const log = (level, message) => {
    setLogs((prev) =>
      [
        { time: new Date().toLocaleTimeString(), level, message },
        ...prev,
      ].slice(0, 200),
    );
  };

  /* ================= WEBSOCKET ================= */

  const connect = () => {
    if (wsRef.current) return;

    setStatus("Connecting…");
    log("INFO", "Connecting to server");

    const ws = new WebSocket(SERVER_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mountedRef.current) return;
      hasEverConnectedRef.current = true;
      setConnected(true);
      setStatus("Connected — enter pairing code");
      log("SUCCESS", "WebSocket connected");
    };

    ws.onerror = () => log("ERROR", "WebSocket error");

    ws.onclose = () => {
      wsRef.current = null;
      if (!mountedRef.current) return;
      setConnected(false);
      setPaired(false);
      setPairingInProgress(false);
      setStatus("Disconnected");
      log("WARN", "WebSocket closed");
    };

    ws.onmessage = async (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      /* ===== PAIRING ===== */
      if (data.type === "AUTH_OK") {
        setPaired(true);
        setPairingInProgress(false);
        setStatus("Paired • Clipboard syncing");
        log("SUCCESS", "Paired with host");
        return;
      }

      if (data.type === "AUTH_FAIL") {
        setPairingInProgress(false);
        setStatus("Invalid pairing code");
        log("ERROR", "Pairing failed");
        return;
      }

      /* ===== CLIPBOARD ===== */
      if (data.type !== "CLIP_SYNC") return;
      if (data.timestamp <= lastTimestampRef.current) return;

      const text = data.payload?.data;
      if (typeof text !== "string") return;

      lastTimestampRef.current = data.timestamp;
      lastSourceRef.current = "remote";
      lastTextRef.current = text;

      await Clipboard.setStringAsync(text);
      setClipboardText(text);

      setHistory((prev) => [
        { text, from: "PC", time: Date.now() },
        ...prev.slice(0, 9),
      ]);

      log("SYNC", "Clipboard received");
    };
  };

  const reconnect = () => {
    if (wsRef.current) return;
    connect();
  };

  useEffect(() => {
    connect();
    return () => {
      mountedRef.current = false;
      wsRef.current?.close();
    };
  }, []);

  /* ================= SEND CLIPBOARD ================= */

  useEffect(() => {
    if (!paired) return;

    const interval = setInterval(async () => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      const text = await Clipboard.getStringAsync();
      if (!text) return;

      if (lastSourceRef.current === "remote") {
        lastSourceRef.current = null;
        return;
      }

      if (text === lastTextRef.current) return;

      lastTextRef.current = text;
      lastSourceRef.current = "local";

      ws.send(
        JSON.stringify({
          type: "CLIP_UPDATE",
          payload: { data: text },
          contentType: "text",
          timestamp: Date.now(),
        }),
      );

      setClipboardText(text);
      setHistory((prev) => [
        { text, from: "Android", time: Date.now() },
        ...prev.slice(0, 9),
      ]);

      log("SYNC", "Clipboard sent");
    }, 700);

    return () => clearInterval(interval);
  }, [paired]);

  /* ================= PAIR ================= */

  const pairWithCode = () => {
    if (!wsRef.current || pairingInProgress || !pairCode) return;

    setPairingInProgress(true);
    setStatus("Pairing…");

    wsRef.current.send(
      JSON.stringify({
        type: "AUTH_PAIR",
        pairingToken: pairCode.trim().toUpperCase(),
        deviceId: DEVICE_ID,
        platform: PLATFORM,
        name: "Android",
      }),
    );
  };

  /* ================= QR ================= */

  const startQR = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    setScanning(true);
  };

  const onQRScanned = ({ data }) => {
    setScanning(false);
    try {
      const parsed = JSON.parse(data);
      if (parsed.pairingToken) {
        setPairCode(parsed.pairingToken);
        setTimeout(pairWithCode, 300);
      }
    } catch {
      log("ERROR", "Invalid QR");
    }
  };

  /* ================= UI ================= */

  if (scanning) {
    return <CameraView style={{ flex: 1 }} onBarcodeScanned={onQRScanned} />;
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>
          Universal Clipboard
        </Text>
        <Switch value={darkMode} onValueChange={setDarkMode} />
      </View>

      <Card theme={theme}>
        <Text style={{ color: theme.muted }}>{status}</Text>
        {hasEverConnectedRef.current && !connected && (
          <Pressable style={styles.reconnect} onPress={reconnect}>
            <Text style={styles.buttonText}>Reconnect</Text>
          </Pressable>
        )}
      </Card>

      <Card theme={theme}>
        <Text style={{ color: theme.muted }}>Current Clipboard</Text>
        <Text style={{ color: theme.text }}>{clipboardText || "(empty)"}</Text>
      </Card>

      {!paired && (
        <Card theme={theme}>
          <TextInput
            style={[styles.input, theme.input]}
            placeholder="Enter pairing code"
            placeholderTextColor={theme.muted}
            value={pairCode}
            onChangeText={setPairCode}
          />

          <View style={styles.row}>
            <Pressable style={styles.button} onPress={pairWithCode}>
              <Text style={styles.buttonText}>Pair</Text>
            </Pressable>
            <Pressable style={styles.button} onPress={startQR}>
              <Text style={styles.buttonText}>QR</Text>
            </Pressable>
          </View>

          {pairingInProgress && <ActivityIndicator />}
        </Card>
      )}

      <Card theme={theme}>
        <Text style={{ color: theme.muted }}>Clipboard History</Text>
        {history.map((h, i) => (
          <Text key={i} style={{ color: theme.text, fontSize: 12 }}>
            • {h.from}: {h.text}
          </Text>
        ))}
      </Card>

      <Card theme={theme}>
        <Pressable onPress={() => setShowLogs(!showLogs)}>
          <Text style={{ color: theme.primary }}>
            {showLogs ? "Hide Logs" : "Show Logs"}
          </Text>
        </Pressable>

        {showLogs &&
          logs.map((l, i) => (
            <Text key={i} style={{ fontSize: 11, color: theme.text }}>
              [{l.time}] {l.level}: {l.message}
            </Text>
          ))}
      </Card>
    </ScrollView>
  );
}

/* ================= UI ================= */

const Card = ({ children, theme }) => (
  <View style={[styles.card, { backgroundColor: theme.card }]}>{children}</View>
);

const dark = {
  bg: "#0f172a",
  card: "#020617",
  text: "#e5e7eb",
  muted: "#94a3b8",
  primary: "#60a5fa",
  input: { borderColor: "#1e293b", color: "#e5e7eb" },
};

const light = {
  bg: "#f4f6f8",
  card: "#ffffff",
  text: "#111827",
  muted: "#6b7280",
  primary: "#2563eb",
  input: { borderColor: "#ccc", color: "#111827" },
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  title: { fontSize: 20, fontWeight: "bold" },
  card: { margin: 16, padding: 14, borderRadius: 12 },
  input: {
    borderWidth: 1,
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  row: { flexDirection: "row", gap: 8 },
  button: {
    flex: 1,
    backgroundColor: "#2563eb",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  reconnect: {
    marginTop: 10,
    backgroundColor: "#ef4444",
    padding: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: { color: "white", fontWeight: "600" },
});
