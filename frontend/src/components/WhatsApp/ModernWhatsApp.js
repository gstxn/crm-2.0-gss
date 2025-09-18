import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Alert,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
  Backdrop,
} from '@mui/material';
import {
  QrCode as QrCodeIcon,
  Wifi as WifiIcon,
  WifiOff as WifiOffIcon,
} from '@mui/icons-material';
import ConversationList from './ConversationList';
import ChatInterface from './ChatInterface';
import whatsappRealTimeService from '../../services/whatsappRealTimeService';
import './ModernWhatsApp.css';

const ModernWhatsApp = () => {
  // Estados principais
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [whatsappStatus, setWhatsappStatus] = useState('disconnected');

  // Estados de UI
  const [qrCode, setQrCode] = useState(null);
  const [showQrDialog, setShowQrDialog] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'info',
  });
  const [typingUsers, setTypingUsers] = useState(new Map());

  // Refs

  // Inicializar conexão
  useEffect(() => {
    initializeConnection();

    return () => {
      whatsappRealTimeService.disconnect();
    };
  }, []);

  // Configurar listeners
  useEffect(() => {
    const messageUnsubscribe = whatsappRealTimeService.onMessage(handleMessage);
    const statusUnsubscribe =
      whatsappRealTimeService.onStatus(handleStatusUpdate);
    const connectionUnsubscribe = whatsappRealTimeService.onConnection(
      handleConnectionUpdate
    );
    const typingUnsubscribe = whatsappRealTimeService.onTyping(handleTyping);

    return () => {
      messageUnsubscribe();
      statusUnsubscribe();
      connectionUnsubscribe();
      typingUnsubscribe();
    };
  }, []);

  // Carregar conversas quando conectado
  useEffect(() => {
    if (connectionStatus === 'connected' && whatsappStatus === 'ready') {
      loadConversations();
    }
  }, [connectionStatus, whatsappStatus]);

  // Carregar mensagens quando conversa é selecionada
  useEffect(() => {
    if (selectedConversation) {
      loadMessages(selectedConversation.id);
    }
  }, [selectedConversation]);

  const initializeConnection = async () => {
    try {
      setLoading(true);
      await whatsappRealTimeService.connect();
      setConnectionStatus('connected');
      showSnackbar('Conectado ao servidor', 'success');
    } catch (error) {
      console.error('Erro ao conectar:', error);
      setConnectionStatus('error');
      showSnackbar('Erro ao conectar ao servidor', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadConversations = async () => {
    try {
      const conversationsData =
        await whatsappRealTimeService.getConversations();
      setConversations(conversationsData || []);
    } catch (error) {
      console.error('Erro ao carregar conversas:', error);
      showSnackbar('Erro ao carregar conversas', 'error');
    }
  };

  const loadMessages = async chatId => {
    try {
      const messagesData = await whatsappRealTimeService.getMessages(chatId);
      setMessages(messagesData || []);
    } catch (error) {
      console.error('Erro ao carregar mensagens:', error);
      showSnackbar('Erro ao carregar mensagens', 'error');
    }
  };

  const handleMessage = useCallback(
    (type, data) => {
      switch (type) {
        case 'received':
          // Adicionar nova mensagem recebida
          if (selectedConversation && data.chatId === selectedConversation.id) {
            setMessages(prev => [...prev, data]);
          }

          // Atualizar conversa com última mensagem
          setConversations(prev =>
            prev.map(conv => {
              if (conv.id === data.chatId) {
                return {
                  ...conv,
                  lastMessage: data,
                  unreadCount:
                    conv.id === selectedConversation?.id
                      ? 0
                      : (conv.unreadCount || 0) + 1,
                };
              }
              return conv;
            })
          );

          // Marcar como lida se a conversa está aberta
          if (selectedConversation && data.chatId === selectedConversation.id) {
            whatsappRealTimeService.markAsRead(data.id, data.chatId);
          }

          showSnackbar('Nova mensagem recebida', 'info');
          break;

        case 'sent':
          // Adicionar mensagem enviada
          if (selectedConversation && data.chatId === selectedConversation.id) {
            setMessages(prev => [
              ...prev,
              { ...data, isFromMe: true, status: 'sending' },
            ]);
          }
          break;

        default:
          break;
      }
    },
    [selectedConversation]
  );

  const handleStatusUpdate = useCallback(data => {
    // Atualizar status da mensagem
    setMessages(prev =>
      prev.map(msg => {
        if (msg.id === data.messageId) {
          return { ...msg, status: data.status };
        }
        return msg;
      })
    );

    // Atualizar status na conversa
    setConversations(prev =>
      prev.map(conv => {
        if (conv.lastMessage?.id === data.messageId) {
          return {
            ...conv,
            lastMessage: { ...conv.lastMessage, status: data.status },
          };
        }
        return conv;
      })
    );
  }, []);

  const handleConnectionUpdate = useCallback((type, data) => {
    switch (type) {
      case 'connected':
        setConnectionStatus('connected');
        break;

      case 'disconnected':
        setConnectionStatus('disconnected');
        showSnackbar('Desconectado do servidor', 'warning');
        break;

      case 'qr_code':
        setQrCode(data);
        setShowQrDialog(true);
        setWhatsappStatus('qr_code');
        break;

      case 'whatsapp_ready':
        setWhatsappStatus('ready');
        setShowQrDialog(false);
        showSnackbar('WhatsApp conectado com sucesso!', 'success');
        break;

      case 'whatsapp_status':
        setWhatsappStatus(data.status);
        break;

      case 'whatsapp_error':
        setWhatsappStatus('error');
        showSnackbar(
          `Erro no WhatsApp: ${data.message || 'Erro desconhecido'}`,
          'error'
        );
        break;

      case 'reconnect_failed':
        setConnectionStatus('error');
        showSnackbar('Falha na reconexão. Tente recarregar a página.', 'error');
        break;

      default:
        break;
    }
  }, []);

  const handleTyping = useCallback(data => {
    setTypingUsers(prev => {
      const newMap = new Map(prev);
      if (data.isTyping) {
        newMap.set(data.chatId, data);
        // Remover após 3 segundos
        setTimeout(() => {
          setTypingUsers(current => {
            const updated = new Map(current);
            updated.delete(data.chatId);
            return updated;
          });
        }, 3000);
      } else {
        newMap.delete(data.chatId);
      }
      return newMap;
    });
  }, []);

  const handleSendMessage = async (message, options = {}) => {
    if (!selectedConversation) return;

    try {
      const result = await whatsappRealTimeService.sendMessage(
        selectedConversation.contact.number,
        message,
        { ...options, chatId: selectedConversation.id }
      );

      // Atualizar mensagem com ID real
      setMessages(prev =>
        prev.map(msg => {
          if (msg.id === result.tempId) {
            return { ...msg, id: result.id, status: 'sent' };
          }
          return msg;
        })
      );

      // Atualizar conversa
      setConversations(prev =>
        prev.map(conv => {
          if (conv.id === selectedConversation.id) {
            return {
              ...conv,
              lastMessage: {
                content: message,
                timestamp: new Date().toISOString(),
                isFromMe: true,
                status: 'sent',
              },
            };
          }
          return conv;
        })
      );
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error);
      showSnackbar('Erro ao enviar mensagem', 'error');

      // Marcar mensagem como erro
      setMessages(prev =>
        prev.map(msg => {
          if (msg.status === 'sending' && msg.content === message) {
            return { ...msg, status: 'error' };
          }
          return msg;
        })
      );
    }
  };

  const handleSelectConversation = conversation => {
    setSelectedConversation(conversation);

    // Marcar conversa como lida
    if (conversation.unreadCount > 0) {
      setConversations(prev =>
        prev.map(conv => {
          if (conv.id === conversation.id) {
            return { ...conv, unreadCount: 0 };
          }
          return conv;
        })
      );
    }
  };

  const handleSendTyping = isTyping => {
    if (selectedConversation) {
      whatsappRealTimeService.sendTyping(
        selectedConversation.contact.number,
        isTyping
      );
    }
  };

  const showSnackbar = (message, severity = 'info') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  const getStatusColor = () => {
    if (connectionStatus !== 'connected') return 'error';
    switch (whatsappStatus) {
      case 'ready':
        return 'success';
      case 'qr_code':
        return 'warning';
      case 'error':
        return 'error';
      default:
        return 'info';
    }
  };

  const getStatusText = () => {
    if (connectionStatus !== 'connected') return 'Desconectado do servidor';
    switch (whatsappStatus) {
      case 'ready':
        return 'WhatsApp conectado';
      case 'qr_code':
        return 'Aguardando QR Code';
      case 'error':
        return 'Erro no WhatsApp';
      case 'connecting':
        return 'Conectando...';
      default:
        return 'Inicializando...';
    }
  };

  if (loading) {
    return (
      <Backdrop open={true} style={{ zIndex: 9999, color: '#fff' }}>
        <Box display='flex' flexDirection='column' alignItems='center' gap={2}>
          <CircularProgress color='inherit' size={60} />
          <Typography variant='h6'>Inicializando WhatsApp...</Typography>
        </Box>
      </Backdrop>
    );
  }

  return (
    <Box className='modern-whatsapp'>
      {/* Status Bar */}
      <Paper className='status-bar' elevation={1}>
        <Box display='flex' alignItems='center' gap={1}>
          {connectionStatus === 'connected' ? (
            <WifiIcon color={getStatusColor()} />
          ) : (
            <WifiOffIcon color='error' />
          )}
          <Typography variant='body2' color={getStatusColor()}>
            {getStatusText()}
          </Typography>
        </Box>
      </Paper>

      {/* Main Content */}
      <Box className='whatsapp-content'>
        <Grid container sx={{ height: '100%' }}>
          {/* Conversations List */}
          <Grid item xs={12} md={4} className='conversations-panel'>
            <ConversationList
              conversations={conversations}
              selectedConversation={selectedConversation}
              onSelectConversation={handleSelectConversation}
              loading={false}
            />
          </Grid>

          {/* Chat Interface */}
          <Grid item xs={12} md={8} className='chat-panel'>
            <ChatInterface
              conversation={selectedConversation}
              messages={messages}
              onSendMessage={handleSendMessage}
              onTyping={handleSendTyping}
              typingUser={
                selectedConversation
                  ? typingUsers.get(selectedConversation.id)
                  : null
              }
              disabled={whatsappStatus !== 'ready'}
            />
          </Grid>
        </Grid>
      </Box>

      {/* QR Code Dialog */}
      <Dialog
        open={showQrDialog}
        onClose={() => setShowQrDialog(false)}
        maxWidth='sm'
        fullWidth
      >
        <DialogTitle>
          <Box display='flex' alignItems='center' gap={1}>
            <QrCodeIcon />
            Conectar WhatsApp
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box
            display='flex'
            flexDirection='column'
            alignItems='center'
            gap={2}
          >
            <Typography variant='body1' textAlign='center'>
              Escaneie o QR Code com seu WhatsApp para conectar
            </Typography>
            {qrCode && (
              <Box
                component='img'
                src={qrCode}
                alt='QR Code'
                sx={{
                  maxWidth: '100%',
                  height: 'auto',
                  border: '1px solid #e0e0e0',
                  borderRadius: 1,
                }}
              />
            )}
            <Typography
              variant='body2'
              color='textSecondary'
              textAlign='center'
            >
              1. Abra o WhatsApp no seu telefone
              <br />
              2. Toque em Menu ou Configurações
              <br />
              3. Toque em WhatsApp Web
              <br />
              4. Aponte seu telefone para esta tela
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowQrDialog(false)}>Fechar</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          variant='filled'
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ModernWhatsApp;
