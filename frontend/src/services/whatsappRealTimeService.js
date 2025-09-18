import io from 'socket.io-client';

class WhatsAppRealTimeService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.messageListeners = new Set();
    this.statusListeners = new Set();
    this.connectionListeners = new Set();
    this.typingListeners = new Set();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
  }

  // Conectar ao servidor WebSocket
  connect() {
    try {
      const serverUrl =
        process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000';

      this.socket = io(serverUrl, {
        transports: ['websocket', 'polling'],
        timeout: 30000,
        forceNew: true,
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5,
      });

      this.setupEventListeners();

      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(
            new Error(
              'Timeout na conexão - Verifique se o servidor está rodando'
            )
          );
        }, 15000);

        this.socket.on('connect', () => {
          clearTimeout(timeout);
          this.isConnected = true;
          this.reconnectAttempts = 0;
          // Conectado ao servidor WhatsApp
          this.notifyConnectionListeners('connected');
          resolve();
        });

        this.socket.on('connect_error', error => {
          clearTimeout(timeout);
          console.error('Erro na conexão:', error);
          this.handleReconnect();
          reject(error);
        });
      });
    } catch (error) {
      console.error('Erro ao conectar:', error);
      throw error;
    }
  }

  // Configurar listeners de eventos
  setupEventListeners() {
    if (!this.socket) return;

    // Evento de desconexão
    this.socket.on('disconnect', reason => {
      // Desconectado do servidor
      this.isConnected = false;
      this.notifyConnectionListeners('disconnected', reason);

      if (reason === 'io server disconnect') {
        // Reconectar se o servidor desconectou
        this.handleReconnect();
      }
    });

    // Nova mensagem recebida
    this.socket.on('message_received', data => {
      // Nova mensagem recebida
      this.notifyMessageListeners('received', data);
    });

    // Status da mensagem atualizado
    this.socket.on('message_status_updated', data => {
      // Status da mensagem atualizado
      this.notifyStatusListeners(data);
    });

    // Status do WhatsApp atualizado
    this.socket.on('whatsapp_status', data => {
      // Status do WhatsApp atualizado
      this.notifyConnectionListeners('whatsapp_status', data);
    });

    // Indicador de digitação
    this.socket.on('typing', data => {
      // Usuário digitando
      this.notifyTypingListeners(data);
    });

    // QR Code para conexão
    this.socket.on('qr_code', qrCode => {
      // QR Code recebido
      this.notifyConnectionListeners('qr_code', qrCode);
    });

    // WhatsApp pronto
    this.socket.on('whatsapp_ready', () => {
      // WhatsApp pronto
      this.notifyConnectionListeners('whatsapp_ready');
    });

    // Erro do WhatsApp
    this.socket.on('whatsapp_error', error => {
      console.error('Erro do WhatsApp:', error);
      this.notifyConnectionListeners('whatsapp_error', error);
    });
  }

  // Enviar mensagem
  async sendMessage(to, message, options = {}) {
    return new Promise((resolve, reject) => {
      if (!this.isConnected || !this.socket) {
        reject(new Error('Não conectado ao servidor'));
        return;
      }

      const messageData = {
        to,
        message,
        timestamp: new Date().toISOString(),
        id: this.generateMessageId(),
        ...options,
      };

      // Timeout para a resposta
      const timeout = setTimeout(() => {
        reject(new Error('Timeout no envio da mensagem'));
      }, 30000);

      // Listener para resposta de sucesso
      const successListener = data => {
        if (data.tempId === messageData.id) {
          clearTimeout(timeout);
          this.socket.off('message_sent', successListener);
          this.socket.off('message_error', errorListener);
          resolve(data);
        }
      };

      // Listener para erro
      const errorListener = error => {
        if (error.tempId === messageData.id) {
          clearTimeout(timeout);
          this.socket.off('message_sent', successListener);
          this.socket.off('message_error', errorListener);
          reject(new Error(error.message || 'Erro ao enviar mensagem'));
        }
      };

      this.socket.on('message_sent', successListener);
      this.socket.on('message_error', errorListener);

      // Enviar mensagem
      this.socket.emit('send_message', messageData);

      // Notificar listeners sobre mensagem enviada
      this.notifyMessageListeners('sent', messageData);
    });
  }

  // Enviar indicador de digitação
  sendTyping(to, isTyping = true) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('typing', {
      to,
      isTyping,
      timestamp: new Date().toISOString(),
    });
  }

  // Marcar mensagem como lida
  markAsRead(messageId, chatId) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('mark_as_read', {
      messageId,
      chatId,
      timestamp: new Date().toISOString(),
    });
  }

  // Buscar conversas
  async getConversations() {
    return new Promise((resolve, reject) => {
      if (!this.isConnected || !this.socket) {
        reject(new Error('Não conectado ao servidor'));
        return;
      }

      const timeout = setTimeout(() => {
        reject(new Error('Timeout ao buscar conversas'));
      }, 10000);

      this.socket.once('conversations_loaded', conversations => {
        clearTimeout(timeout);
        resolve(conversations);
      });

      this.socket.emit('get_conversations');
    });
  }

  // Buscar mensagens de uma conversa
  async getMessages(chatId, limit = 50, offset = 0) {
    return new Promise((resolve, reject) => {
      if (!this.isConnected || !this.socket) {
        reject(new Error('Não conectado ao servidor'));
        return;
      }

      const timeout = setTimeout(() => {
        reject(new Error('Timeout ao buscar mensagens'));
      }, 10000);

      this.socket.once('messages_loaded', data => {
        if (data.chatId === chatId) {
          clearTimeout(timeout);
          resolve(data.messages);
        }
      });

      this.socket.emit('get_messages', { chatId, limit, offset });
    });
  }

  // Gerenciar reconexão
  handleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Máximo de tentativas de reconexão atingido');
      this.notifyConnectionListeners('reconnect_failed');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

    // Tentativa de reconexão em andamento

    setTimeout(() => {
      this.connect().catch(error => {
        console.error('Erro na reconexão:', error);
        this.handleReconnect();
      });
    }, delay);
  }

  // Adicionar listener para mensagens
  onMessage(callback) {
    this.messageListeners.add(callback);
    return () => this.messageListeners.delete(callback);
  }

  // Adicionar listener para status
  onStatus(callback) {
    this.statusListeners.add(callback);
    return () => this.statusListeners.delete(callback);
  }

  // Adicionar listener para conexão
  onConnection(callback) {
    this.connectionListeners.add(callback);
    return () => this.connectionListeners.delete(callback);
  }

  // Adicionar listener para digitação
  onTyping(callback) {
    this.typingListeners.add(callback);
    return () => this.typingListeners.delete(callback);
  }

  // Notificar listeners de mensagens
  notifyMessageListeners(type, data) {
    this.messageListeners.forEach(callback => {
      try {
        callback(type, data);
      } catch (error) {
        console.error('Erro no listener de mensagem:', error);
      }
    });
  }

  // Notificar listeners de status
  notifyStatusListeners(data) {
    this.statusListeners.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('Erro no listener de status:', error);
      }
    });
  }

  // Notificar listeners de conexão
  notifyConnectionListeners(type, data) {
    this.connectionListeners.forEach(callback => {
      try {
        callback(type, data);
      } catch (error) {
        console.error('Erro no listener de conexão:', error);
      }
    });
  }

  // Notificar listeners de digitação
  notifyTypingListeners(data) {
    this.typingListeners.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('Erro no listener de digitação:', error);
      }
    });
  }

  // Gerar ID único para mensagem
  generateMessageId() {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Desconectar
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.isConnected = false;
    this.messageListeners.clear();
    this.statusListeners.clear();
    this.connectionListeners.clear();
    this.typingListeners.clear();
  }

  // Verificar se está conectado
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      socketId: this.socket?.id,
    };
  }
}

// Instância singleton
const whatsappRealTimeService = new WhatsAppRealTimeService();

export default whatsappRealTimeService;
