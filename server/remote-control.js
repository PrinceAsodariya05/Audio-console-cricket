import { WebSocket, WebSocketServer } from 'ws';

const port = Number(process.env.REMOTE_PORT || 8787);
const host = process.env.REMOTE_HOST || '0.0.0.0';
const sessions = new Map();
const allowedActions = new Set([
  'playDeck',
  'pauseDeck',
  'stopDeck',
  'setDeckVolume',
  'setDeckLoop',
  'seekDeck',
  'pauseAll',
  'setMicActive',
  'setDuckReductionPercent',
  'setPadVolume',
  'updatePad',
  'addCustomPad',
  'triggerPad',
  'setPadPaused',
  'reorderPads',
  'movePad',
]);

const server = new WebSocketServer({ host, port, maxPayload: 32 * 1024 });

function send(socket, message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function closeWithError(socket, message) {
  send(socket, { type: 'error', message });
  socket.close(1008, message);
}

server.on('connection', (socket) => {
  socket.sessionCode = '';
  socket.role = '';

  socket.on('message', (rawMessage) => {
    let message;
    try {
      message = JSON.parse(rawMessage.toString());
    } catch {
      closeWithError(socket, 'Invalid message.');
      return;
    }

    if (message.type === 'join') {
      const code = String(message.code || '').toUpperCase();
      if (!/^[A-Z0-9]{6,12}$/.test(code)) {
        closeWithError(socket, 'Session code must be 6 to 12 letters or numbers.');
        return;
      }
      if (!['host', 'controller'].includes(message.role)) {
        closeWithError(socket, 'Unknown console role.');
        return;
      }

      let session = sessions.get(code);
      if (message.role === 'host') {
        if (session?.host) {
          closeWithError(socket, 'A host is already connected to this session.');
          return;
        }
        session ||= { host: null, controller: null, snapshot: null };
        session.host = socket;
        sessions.set(code, session);
      } else {
        if (!session?.host) {
          closeWithError(socket, 'No host is connected with that session code.');
          return;
        }
        if (session.controller) {
          closeWithError(socket, 'A controller is already connected to this session.');
          return;
        }
        session.controller = socket;
      }

      socket.role = message.role;
      socket.sessionCode = code;
      send(socket, { type: 'joined', role: socket.role, code });
      if (socket.role === 'controller') {
        send(session.host, { type: 'controller-connected' });
        if (session.snapshot) send(socket, { type: 'snapshot', state: session.snapshot });
      } else if (session.controller) {
        send(socket, { type: 'controller-connected' });
      }
      return;
    }

    const session = sessions.get(socket.sessionCode);
    if (!session) return;
    if (message.type === 'snapshot' && socket.role === 'host') {
      session.snapshot = message.state;
      send(session.controller, { type: 'snapshot', state: message.state });
      return;
    }
    if (
      message.type === 'command'
      && socket.role === 'controller'
      && allowedActions.has(message.action)
      && Array.isArray(message.args)
      && message.args.length <= 4
    ) {
      send(session.host, { type: 'command', action: message.action, args: message.args });
    }
  });

  socket.on('close', () => {
    const session = sessions.get(socket.sessionCode);
    if (!session) return;
    if (socket.role === 'host') {
      send(session.controller, { type: 'host-disconnected' });
      sessions.delete(socket.sessionCode);
    } else if (socket.role === 'controller' && session.controller === socket) {
      session.controller = null;
      send(session.host, { type: 'controller-disconnected' });
    }
  });
});

server.on('listening', () => {
  console.log(`Remote control relay listening on ws://${host}:${port}`);
});

server.on('error', (error) => {
  console.error(`Remote control relay failed: ${error.message}`);
  process.exitCode = 1;
});