const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcodeTerminal = require('qrcode-terminal');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const WhatsAppMessage = require('../models/WhatsAppMessage');
const MedicoDisparo = require('../models/MedicoDisparo');
const DisparoLog = require('../models/DisparoLog');

class WhatsAppService {
  constructor() {
    this.client = null;
    this.isReady = false;
    this.qrCode = null;
    this.sessionPath = path.join(__dirname, '../sessions/whatsapp');
    this.callbacks = {
      onQR: null,
      onReady: null,
      onMessage: null,
      onDisconnected: null
    };
  }

  async initialize() {
    try {
      console.log('🔄 Iniciando inicialização do WhatsApp...');
      
      // Criar diretório de sessões se não existir
      if (!fs.existsSync(this.sessionPath)) {
        console.log('📁 Criando diretório de sessões:', this.sessionPath);
        fs.mkdirSync(this.sessionPath, { recursive: true });
      } else {
        console.log('📁 Diretório de sessões já existe:', this.sessionPath);
      }

      console.log('🤖 Criando cliente WhatsApp...');
      this.client = new Client({
        authStrategy: new LocalAuth({
          clientId: 'crm-whatsapp',
          dataPath: this.sessionPath
        }),
        puppeteer: {
          headless: false, // Modo não-headless para debug
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-web-security',
            '--disable-features=VizDisplayCompositor',
            '--disable-background-timer-throttling',
            '--disable-backgrounding-occluded-windows',
            '--disable-renderer-backgrounding',
            '--no-first-run',
            '--disable-gpu',
            '--disable-extensions',
            '--disable-default-apps'
          ],
          timeout: 120000, // Aumentar timeout para 2 minutos
          slowMo: 100 // Adicionar delay entre ações
        }
      });

      console.log('🎧 Configurando event listeners...');
      this.setupEventListeners();
      
      console.log('⏳ Iniciando cliente WhatsApp...');
      
      // Aguardar inicialização completa
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          console.error('⏰ Timeout na inicialização do WhatsApp (60s)');
          reject(new Error('WhatsApp initialization timeout'));
        }, 60000); // 60 segundos timeout

        this.client.once('ready', () => {
          clearTimeout(timeout);
          console.log('✅ WhatsApp client initialized and ready');
          resolve();
        });

        this.client.once('qr', (qr) => {
          console.log('📱 QR Code gerado! Escaneie com seu WhatsApp para conectar.');
        });

        this.client.once('auth_failure', (msg) => {
          console.error('❌ Falha na autenticação:', msg);
          clearTimeout(timeout);
          reject(new Error('Authentication failed: ' + msg));
        });

        this.client.once('disconnected', (reason) => {
          console.log('🔌 Cliente desconectado:', reason);
        });

        this.client.on('loading_screen', (percent, message) => {
          console.log('⏳ Loading screen:', percent + '%', message);
        });

        this.client.on('authenticated', () => {
          console.log('🔐 Cliente autenticado!');
        });

        this.client.on('auth_failure', (msg) => {
          console.log('❌ Falha na autenticação:', msg);
        });

        this.client.on('change_state', (state) => {
          console.log('🔄 Estado mudou para:', state);
        });

        console.log('🚀 Chamando client.initialize()...');
        
        // Inicializar cliente
        this.client.initialize().catch((error) => {
          console.error('💥 Erro ao inicializar cliente:', error);
          console.error('Stack trace completo:', error.stack);
          clearTimeout(timeout);
          reject(error);
        });
      });
      
    } catch (error) {
      console.error('Error initializing WhatsApp client:', error);
      console.error('Stack trace completo:', error.stack);
      throw error;
    }
  }

  setupEventListeners() {
    console.log('🎧 Configurando event listener para QR code...');
    this.client.on('qr', async (qr) => {
      console.log('📱 QR Code received! Tamanho:', qr.length);
      console.log('📱 QR Code primeiros 50 caracteres:', qr.substring(0, 50));
      
      try {
        // Gerar QR code como imagem base64
        console.log('🖼️ Gerando imagem do QR code...');
        const qrCodeImage = await QRCode.toDataURL(qr, {
          width: 300,
          margin: 2,
          color: {
            dark: '#000000',
            light: '#FFFFFF'
          }
        });
        
        // Remover o prefixo data:image/png;base64, para armazenar apenas o base64
        this.qrCode = qrCodeImage.replace(/^data:image\/png;base64,/, '');
        console.log('✅ QR code armazenado com sucesso');
        
        // Mostrar QR code no terminal
        console.log('🖥️ Exibindo QR code no terminal...');
        qrcodeTerminal.generate(qr, { small: true });
        
        if (this.callbacks.onQR) {
          console.log('📞 Chamando callback onQR...');
          this.callbacks.onQR(qr);
        }
      } catch (error) {
        console.error('❌ Error generating QR code image:', error);
        this.qrCode = qr; // Fallback para string bruta
      }
    });

    this.client.on('ready', () => {
      console.log('WhatsApp client is ready!');
      this.isReady = true;
      this.qrCode = null;
      
      if (this.callbacks.onReady) {
        this.callbacks.onReady();
      }
    });

    this.client.on('message', async (message) => {
      console.log('Message received:', message.from, message.body);
      
      // Processar e salvar mensagem recebida
      await this.processIncomingMessage(message);
      
      if (this.callbacks.onMessage) {
        this.callbacks.onMessage(message);
      }
    });

    this.client.on('disconnected', (reason) => {
      console.log('WhatsApp client disconnected:', reason);
      this.isReady = false;
      
      if (this.callbacks.onDisconnected) {
        this.callbacks.onDisconnected(reason);
      }
    });

    this.client.on('auth_failure', (message) => {
      console.error('Authentication failed:', message);
    });
  }

  async sendMessage(number, message, mediaPath = null, options = {}) {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    try {
      // Formatar número para padrão internacional
      const formattedNumber = this.formatPhoneNumber(number);
      const chatId = `${formattedNumber}@c.us`;

      let result;
      
      if (mediaPath && fs.existsSync(mediaPath)) {
        const media = MessageMedia.fromFilePath(mediaPath);
        result = await this.client.sendMessage(chatId, media, { caption: message });
      } else {
        result = await this.client.sendMessage(chatId, message);
      }

      console.log(`Message sent to ${number}:`, result.id._serialized);
      
      // Salvar mensagem enviada no banco
      await this.saveOutgoingMessage({
        messageId: result.id._serialized,
        to: formattedNumber,
        body: message,
        chatId: chatId,
        timestamp: new Date()
      });
      
      // Registrar no log de disparo se houver disparoId
      if (options.disparoId && options.medicoId) {
        try {
          const log = await DisparoLog.findOne({ 
            disparoId: options.disparoId, 
            medicoId: options.medicoId 
          });
          
          if (log) {
            await log.marcarComoEnviado(result.id._serialized, chatId);
          }
        } catch (logError) {
          console.error('Erro ao atualizar log de disparo:', logError);
        }
      }
      
      return {
        success: true,
        messageId: result.id._serialized,
        timestamp: new Date()
      };
    } catch (error) {
      console.error(`Error sending message to ${number}:`, error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date()
      };
    }
  }

  async sendBulkMessages(contacts, message, options = {}) {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    const results = [];
    const delay = options.delay || 2000; // 2 segundos entre mensagens por padrão
    const batchSize = options.batchSize || 10; // 10 mensagens por lote

    for (let i = 0; i < contacts.length; i += batchSize) {
      const batch = contacts.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (contact, index) => {
        // Delay progressivo dentro do lote
        await this.sleep(index * delay);
        
        const personalizedMessage = this.personalizeMessage(message, contact);
        const result = await this.sendMessage(contact.phone, personalizedMessage);
        
        return {
          contact,
          result,
          sentAt: new Date()
        };
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // Delay entre lotes
      if (i + batchSize < contacts.length) {
        await this.sleep(delay * 2);
      }
    }

    return results;
  }

  personalizeMessage(template, contact) {
    let message = template;
    
    // Substituir variáveis no template
    if (contact.nome) {
      message = message.replace(/{{nome}}/g, contact.nome);
    }
    if (contact.especialidade) {
      message = message.replace(/{{especialidade}}/g, contact.especialidade);
    }
    if (contact.cidade) {
      message = message.replace(/{{cidade}}/g, contact.cidade);
    }
    
    return message;
  }

  formatPhoneNumber(number) {
    // Remove todos os caracteres não numéricos
    let cleaned = number.replace(/\D/g, '');
    
    // Se não começar com código do país, adicionar 55 (Brasil)
    if (!cleaned.startsWith('55') && cleaned.length <= 11) {
      cleaned = '55' + cleaned;
    }
    
    // Adicionar 9 no celular se necessário (padrão brasileiro)
    if (cleaned.startsWith('55') && cleaned.length === 12) {
      const ddd = cleaned.substring(2, 4);
      const numero = cleaned.substring(4);
      if (!numero.startsWith('9')) {
        cleaned = '55' + ddd + '9' + numero;
      }
    }
    
    return cleaned;
  }

  async getChats() {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    try {
      const chats = await this.client.getChats();
      return chats.map(chat => ({
        id: chat.id._serialized,
        name: chat.name,
        isGroup: chat.isGroup,
        unreadCount: chat.unreadCount,
        lastMessage: chat.lastMessage
      }));
    } catch (error) {
      console.error('Error getting chats:', error);
      throw error;
    }
  }

  async getContactInfo(number) {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    try {
      const formattedNumber = this.formatPhoneNumber(number);
      const contact = await this.client.getContactById(`${formattedNumber}@c.us`);
      
      return {
        id: contact.id._serialized,
        name: contact.name || contact.pushname,
        number: contact.number,
        isBlocked: contact.isBlocked,
        isWAContact: contact.isWAContact
      };
    } catch (error) {
      console.error('Error getting contact info:', error);
      return null;
    }
  }

  getStatus() {
    return {
      isReady: this.isReady,
      hasQRCode: !!this.qrCode,
      qrCode: this.qrCode
    };
  }

  onQR(callback) {
    this.callbacks.onQR = callback;
  }

  onReady(callback) {
    this.callbacks.onReady = callback;
  }

  onMessage(callback) {
    this.callbacks.onMessage = callback;
  }

  onDisconnected(callback) {
    this.callbacks.onDisconnected = callback;
  }

  async disconnect() {
    if (this.client) {
      await this.client.destroy();
      this.isReady = false;
      console.log('WhatsApp client disconnected');
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async processIncomingMessage(message) {
    try {
      // Extrair número do remetente
      const fromNumber = message.from.replace('@c.us', '');
      
      // Buscar contato no banco de dados
      const contact = await this.findContactByPhone(fromNumber);
      
      // Verificar se tem mídia
      const hasMedia = message.hasMedia;
      let mediaInfo = null;
      
      if (hasMedia) {
        try {
          const media = await message.downloadMedia();
          mediaInfo = {
            hasMedia: true,
            mediaType: media.mimetype,
            mediaSize: media.data ? Buffer.from(media.data, 'base64').length : 0,
            mediaFilename: media.filename || 'unknown'
          };
        } catch (error) {
          console.error('Error downloading media:', error);
          mediaInfo = { hasMedia: true, mediaType: 'unknown' };
        }
      }
      
      // Criar registro da mensagem
      const messageData = {
        messageId: message.id._serialized,
        from: fromNumber,
        fromName: message._data.notifyName || contact?.nome || '',
        body: message.body || '[Mídia]',
        type: message.type || 'chat',
        direction: 'incoming',
        status: 'received',
        media: mediaInfo || { hasMedia: false },
        contactId: contact?._id,
        chatId: message.from,
        isGroup: message.from.includes('@g.us'),
        timestamp: new Date(message.timestamp * 1000),
        processed: false
      };
      
      // Salvar no banco
      const savedMessage = await WhatsAppMessage.create(messageData);
      
      // Atualizar último contato do médico
      if (contact) {
        await MedicoDisparo.findByIdAndUpdate(contact._id, {
          $set: {
            dataUltimoContato: new Date(),
            statusResposta: 'respondeu'
          }
        });
      }
      
      console.log(`Incoming message saved: ${savedMessage._id}`);
      return savedMessage;
    } catch (error) {
      console.error('Error processing incoming message:', error);
    }
  }

  async saveOutgoingMessage(messageInfo) {
    try {
      // Buscar contato pelo telefone
      const contact = await this.findContactByPhone(messageInfo.to);
      
      const messageData = {
        messageId: messageInfo.messageId,
        from: 'self',
        fromName: 'CRM System',
        body: messageInfo.body,
        type: 'chat',
        direction: 'outgoing',
        status: 'sent',
        media: { hasMedia: false },
        contactId: contact?._id,
        chatId: messageInfo.chatId,
        isGroup: false,
        timestamp: messageInfo.timestamp,
        processed: true
      };
      
      const savedMessage = await WhatsAppMessage.create(messageData);
      console.log(`Outgoing message saved: ${savedMessage._id}`);
      return savedMessage;
    } catch (error) {
      console.error('Error saving outgoing message:', error);
    }
  }

  async findContactByPhone(phoneNumber) {
    try {
      // Normalizar número
      const normalizedPhone = this.formatPhoneNumber(phoneNumber);
      
      // Buscar por diferentes formatos do número
      const searchPatterns = [
        normalizedPhone,
        normalizedPhone.substring(2), // Sem código do país
        normalizedPhone.substring(4), // Sem código do país e DDD
      ];
      
      for (const pattern of searchPatterns) {
        const contact = await MedicoDisparo.findOne({
          $or: [
            { telefone: pattern },
            { telefone: { $regex: pattern.substring(-9), $options: 'i' } }, // Últimos 9 dígitos
            { celular: pattern },
            { celular: { $regex: pattern.substring(-9), $options: 'i' } }
          ]
        });
        
        if (contact) {
          return contact;
        }
      }
      
      return null;
    } catch (error) {
      console.error('Error finding contact by phone:', error);
      return null;
    }
  }

  async getMessageHistory(chatId, limit = 50) {
    try {
      return await WhatsAppMessage.getConversation(chatId, limit);
    } catch (error) {
      console.error('Error getting message history:', error);
      return [];
    }
  }

  async getUnreadMessages() {
    try {
      return await WhatsAppMessage.find({
        direction: 'incoming',
        status: 'received'
      })
      .populate('contact', 'nome telefone especialidade cidade')
      .sort({ timestamp: -1 })
      .limit(100);
    } catch (error) {
      console.error('Error getting unread messages:', error);
      return [];
    }
  }

  async markMessageAsRead(messageId) {
    try {
      const message = await WhatsAppMessage.findOne({ messageId });
      if (message) {
        return await message.markAsRead();
      }
      return null;
    } catch (error) {
      console.error('Error marking message as read:', error);
      return null;
    }
  }

  async replyToMessage(messageId, replyText) {
    try {
      const originalMessage = await WhatsAppMessage.findOne({ messageId });
      if (!originalMessage) {
        throw new Error('Original message not found');
      }
      
      // Enviar resposta
      const result = await this.sendMessage(
        originalMessage.from,
        replyText
      );
      
      if (result.success) {
        // Marcar mensagem original como respondida
        await originalMessage.markAsReplied();
        
        // Atualizar mensagem enviada com referência à original
        await WhatsAppMessage.findOneAndUpdate(
          { messageId: result.messageId },
          { replyToMessageId: messageId }
        );
      }
      
      return result;
    } catch (error) {
      console.error('Error replying to message:', error);
      throw error;
    }
  }

  // Métodos para gerenciamento de filas
  async getQueueStats() {
    try {
      // Retorna estatísticas básicas das filas
      const totalMessages = await WhatsAppMessage.countDocuments();
      const pendingMessages = await WhatsAppMessage.countDocuments({ status: 'pending' });
      const sentMessages = await WhatsAppMessage.countDocuments({ status: 'sent' });
      const failedMessages = await WhatsAppMessage.countDocuments({ status: 'failed' });
      
      return {
        total: totalMessages,
        pending: pendingMessages,
        sent: sentMessages,
        failed: failedMessages,
        isReady: this.isReady
      };
    } catch (error) {
      console.error('Error getting queue stats:', error);
      return {
        total: 0,
        pending: 0,
        sent: 0,
        failed: 0,
        isReady: this.isReady
      };
    }
  }

  async pauseQueue(queueType) {
    try {
      console.log(`Pausando fila: ${queueType}`);
      // Implementação básica - pode ser expandida conforme necessário
      return { success: true, message: `Fila ${queueType} pausada` };
    } catch (error) {
      console.error('Error pausing queue:', error);
      throw error;
    }
  }

  async resumeQueue(queueType) {
    try {
      console.log(`Retomando fila: ${queueType}`);
      // Implementação básica - pode ser expandida conforme necessário
      return { success: true, message: `Fila ${queueType} retomada` };
    } catch (error) {
      console.error('Error resuming queue:', error);
      throw error;
    }
  }

  async clearQueue(queueType, state = null) {
    try {
      console.log(`Limpando fila: ${queueType}, estado: ${state}`);
      
      let filter = {};
      if (state) {
        filter.status = state;
      }
      
      // Remove mensagens baseado no filtro
      const result = await WhatsAppMessage.deleteMany(filter);
      
      return { 
        success: true, 
        message: `Fila ${queueType} limpa`,
        deletedCount: result.deletedCount
      };
    } catch (error) {
      console.error('Error clearing queue:', error);
      throw error;
    }
  }
}

module.exports = WhatsAppService;