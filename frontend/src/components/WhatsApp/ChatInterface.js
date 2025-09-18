import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  IconButton,
  Avatar,
  Chip,
  InputAdornment,
  Tooltip,
  CircularProgress,
} from '@mui/material';
import {
  Send as SendIcon,
  AttachFile as AttachIcon,
  EmojiEmotions as EmojiIcon,
  MoreVert as MoreIcon,
  Phone as PhoneIcon,
  VideoCall as VideoIcon,
  Search as SearchIcon,
  ArrowBack as BackIcon,
  Check as CheckIcon,
  DoneAll as DoneAllIcon,
  Schedule as ScheduleIcon,
} from '@mui/icons-material';
import { format, isToday, isYesterday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import './ChatInterface.css';

const ChatInterface = ({
  selectedChat,
  messages = [],
  onSendMessage,
  onBackToList,
  loading = false,
  currentUser = null,
}) => {
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto scroll para a última mensagem
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Foco no input quando o chat é selecionado
  useEffect(() => {
    if (selectedChat && inputRef.current) {
      inputRef.current.focus();
    }
  }, [selectedChat]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async () => {
    if (!messageText.trim() || sending) return;

    setSending(true);
    try {
      await onSendMessage(messageText.trim());
      setMessageText('');
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error);
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatMessageTime = timestamp => {
    const date = new Date(timestamp);
    if (isToday(date)) {
      return format(date, 'HH:mm');
    } else if (isYesterday(date)) {
      return 'Ontem ' + format(date, 'HH:mm');
    } else {
      return format(date, 'dd/MM HH:mm', { locale: ptBR });
    }
  };

  const getMessageStatusIcon = status => {
    switch (status) {
      case 'sending':
        return <ScheduleIcon sx={{ fontSize: 14, color: '#8696a0' }} />;
      case 'sent':
        return <CheckIcon sx={{ fontSize: 14, color: '#8696a0' }} />;
      case 'delivered':
        return <DoneAllIcon sx={{ fontSize: 14, color: '#8696a0' }} />;
      case 'read':
        return <DoneAllIcon sx={{ fontSize: 14, color: '#53bdeb' }} />;
      default:
        return null;
    }
  };

  const isFromCurrentUser = message => {
    return (
      message.direction === 'outgoing' || message.from === currentUser?.phone
    );
  };

  if (!selectedChat) {
    return (
      <Box
        className='chat-interface-empty'
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          backgroundColor: '#f0f2f5',
          color: '#8696a0',
        }}
      >
        <Box sx={{ textAlign: 'center', maxWidth: 400 }}>
          <Typography variant='h5' gutterBottom>
            WhatsApp CRM
          </Typography>
          <Typography variant='body1'>
            Selecione uma conversa para começar a enviar mensagens
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      className='chat-interface'
      sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      {/* Header do Chat */}
      <Paper
        elevation={1}
        className='chat-header'
        sx={{
          p: 2,
          backgroundColor: '#f0f2f5',
          borderBottom: '1px solid #e0e0e0',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <IconButton onClick={onBackToList} sx={{ display: { md: 'none' } }}>
          <BackIcon />
        </IconButton>

        <Avatar
          sx={{
            width: 40,
            height: 40,
            backgroundColor: '#25d366',
          }}
        >
          {selectedChat.name?.charAt(0)?.toUpperCase() || '?'}
        </Avatar>

        <Box sx={{ flex: 1 }}>
          <Typography variant='subtitle1' fontWeight='bold'>
            {selectedChat.name || selectedChat.from || 'Contato'}
          </Typography>
          <Typography variant='caption' color='textSecondary'>
            {selectedChat.isOnline
              ? 'Online'
              : `Visto por último ${formatMessageTime(selectedChat.lastSeen)}`}
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title='Buscar'>
            <IconButton>
              <SearchIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title='Chamada de voz'>
            <IconButton>
              <PhoneIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title='Chamada de vídeo'>
            <IconButton>
              <VideoIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title='Mais opções'>
            <IconButton>
              <MoreIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </Paper>

      {/* Área de Mensagens */}
      <Box
        className='messages-container'
        sx={{
          flex: 1,
          overflowY: 'auto',
          backgroundColor: '#efeae2',
          backgroundImage:
            'url("data:image/svg+xml,%3Csvg width="100" height="100" xmlns="http://www.w3.org/2000/svg"%3E%3Cdefs%3E%3Cpattern id="a" patternUnits="userSpaceOnUse" width="100" height="100"%3E%3Cpath d="M0 0h100v100H0z" fill="%23efeae2"/%3E%3Cpath d="M20 20h60v60H20z" fill="none" stroke="%23d1d7db" stroke-width=".5" opacity=".1"/%3E%3C/pattern%3E%3C/defs%3E%3Crect width="100%25" height="100%25" fill="url(%23a)"/%3E%3C/svg%3E")',
          p: 2,
        }}
      >
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {messages.map((message, index) => {
              const isFromMe = isFromCurrentUser(message);
              const showDate =
                index === 0 ||
                !isSameDay(
                  new Date(messages[index - 1].timestamp),
                  new Date(message.timestamp)
                );

              return (
                <React.Fragment key={message._id || index}>
                  {showDate && (
                    <Box
                      sx={{ display: 'flex', justifyContent: 'center', my: 2 }}
                    >
                      <Chip
                        label={formatMessageTime(message.timestamp)}
                        size='small'
                        sx={{
                          backgroundColor: 'rgba(0,0,0,0.1)',
                          color: '#8696a0',
                          fontSize: '0.75rem',
                        }}
                      />
                    </Box>
                  )}

                  <Box
                    className={`message ${isFromMe ? 'message-outgoing' : 'message-incoming'}`}
                    sx={{
                      display: 'flex',
                      justifyContent: isFromMe ? 'flex-end' : 'flex-start',
                      mb: 1,
                    }}
                  >
                    <Paper
                      elevation={1}
                      sx={{
                        maxWidth: '70%',
                        p: 1.5,
                        backgroundColor: isFromMe ? '#dcf8c6' : '#ffffff',
                        borderRadius: '8px',
                        position: 'relative',
                        '&::before': isFromMe
                          ? {
                              content: '""',
                              position: 'absolute',
                              top: 0,
                              right: -8,
                              width: 0,
                              height: 0,
                              borderLeft: '8px solid #dcf8c6',
                              borderTop: '8px solid transparent',
                            }
                          : {
                              content: '""',
                              position: 'absolute',
                              top: 0,
                              left: -8,
                              width: 0,
                              height: 0,
                              borderRight: '8px solid #ffffff',
                              borderTop: '8px solid transparent',
                            },
                      }}
                    >
                      <Typography
                        variant='body2'
                        sx={{ wordBreak: 'break-word' }}
                      >
                        {message.body || message.content}
                      </Typography>

                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: 0.5,
                          mt: 0.5,
                        }}
                      >
                        <Typography
                          variant='caption'
                          sx={{
                            fontSize: '0.7rem',
                            color: '#8696a0',
                          }}
                        >
                          {format(new Date(message.timestamp), 'HH:mm')}
                        </Typography>
                        {isFromMe && getMessageStatusIcon(message.status)}
                      </Box>
                    </Paper>
                  </Box>
                </React.Fragment>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </Box>

      {/* Input de Mensagem */}
      <Paper
        elevation={1}
        className='message-input'
        sx={{
          p: 2,
          backgroundColor: '#f0f2f5',
          borderTop: '1px solid #e0e0e0',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
          <Tooltip title='Anexar arquivo'>
            <IconButton>
              <AttachIcon />
            </IconButton>
          </Tooltip>

          <TextField
            ref={inputRef}
            fullWidth
            multiline
            maxRows={4}
            placeholder='Digite uma mensagem'
            value={messageText}
            onChange={e => setMessageText(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={sending}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '20px',
                backgroundColor: '#ffffff',
              },
            }}
            InputProps={{
              endAdornment: (
                <InputAdornment position='end'>
                  <Tooltip title='Emoji'>
                    <IconButton>
                      <EmojiIcon />
                    </IconButton>
                  </Tooltip>
                </InputAdornment>
              ),
            }}
          />

          <Tooltip title='Enviar mensagem'>
            <IconButton
              onClick={handleSendMessage}
              disabled={!messageText.trim() || sending}
              sx={{
                backgroundColor: '#25d366',
                color: 'white',
                '&:hover': {
                  backgroundColor: '#1da851',
                },
                '&:disabled': {
                  backgroundColor: '#8696a0',
                },
              }}
            >
              {sending ? (
                <CircularProgress size={20} color='inherit' />
              ) : (
                <SendIcon />
              )}
            </IconButton>
          </Tooltip>
        </Box>
      </Paper>
    </Box>
  );
};

// Função auxiliar para verificar se duas datas são do mesmo dia
const isSameDay = (date1, date2) => {
  return (
    date1.getDate() === date2.getDate() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getFullYear() === date2.getFullYear()
  );
};

export default ChatInterface;
