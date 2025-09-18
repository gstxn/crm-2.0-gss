import React, { useState, useEffect } from 'react';
import {
  Box,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Typography,
  Badge,
  Chip,
  TextField,
  InputAdornment,
  Divider,
  Paper,
} from '@mui/material';
import {
  Search as SearchIcon,
  Person as PersonIcon,
  Done as DoneIcon,
  DoneAll as DoneAllIcon,
  Schedule as ScheduleIcon,
} from '@mui/icons-material';
import { format, isToday, isYesterday } from 'date-fns';
import './ConversationList.css';

const ConversationList = ({
  conversations = [],
  selectedConversation,
  onSelectConversation,
  onSearchConversations,
  loading = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredConversations, setFilteredConversations] =
    useState(conversations);

  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredConversations(conversations);
    } else {
      const filtered = conversations.filter(
        conversation =>
          conversation.contact?.name
            ?.toLowerCase()
            .includes(searchTerm.toLowerCase()) ||
          conversation.contact?.number?.includes(searchTerm) ||
          conversation.lastMessage?.content
            ?.toLowerCase()
            .includes(searchTerm.toLowerCase())
      );
      setFilteredConversations(filtered);
    }
  }, [searchTerm, conversations]);

  const handleSearchChange = event => {
    const value = event.target.value;
    setSearchTerm(value);
    if (onSearchConversations) {
      onSearchConversations(value);
    }
  };

  const formatMessageTime = timestamp => {
    if (!timestamp) return '';

    const date = new Date(timestamp);

    if (isToday(date)) {
      return format(date, 'HH:mm');
    } else if (isYesterday(date)) {
      return 'Ontem';
    } else {
      return format(date, 'dd/MM/yyyy');
    }
  };

  const getMessageStatusIcon = status => {
    switch (status) {
      case 'sending':
        return <ScheduleIcon className='status-icon status-sending' />;
      case 'sent':
        return <DoneIcon className='status-icon status-sent' />;
      case 'delivered':
        return <DoneAllIcon className='status-icon status-delivered' />;
      case 'read':
        return <DoneAllIcon className='status-icon status-read' />;
      default:
        return null;
    }
  };

  const truncateMessage = (message, maxLength = 50) => {
    if (!message) return '';
    return message.length > maxLength
      ? `${message.substring(0, maxLength)}...`
      : message;
  };

  const getContactInitials = name => {
    if (!name) return '?';
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  const getContactColor = name => {
    if (!name) return '#8696a0';
    const colors = [
      '#e91e63',
      '#9c27b0',
      '#673ab7',
      '#3f51b5',
      '#2196f3',
      '#00bcd4',
      '#009688',
      '#4caf50',
      '#8bc34a',
      '#cddc39',
      '#ffeb3b',
      '#ffc107',
      '#ff9800',
      '#ff5722',
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  if (loading) {
    return (
      <Box className='conversation-list-container'>
        <Box className='search-container'>
          <TextField
            fullWidth
            placeholder='Pesquisar conversas...'
            variant='outlined'
            size='small'
            disabled
            InputProps={{
              startAdornment: (
                <InputAdornment position='start'>
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
          />
        </Box>
        <Box className='loading-conversations'>
          {[1, 2, 3, 4, 5].map(item => (
            <Box key={item} className='conversation-skeleton'>
              <Box className='skeleton-avatar' />
              <Box className='skeleton-content'>
                <Box className='skeleton-line skeleton-name' />
                <Box className='skeleton-line skeleton-message' />
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    );
  }

  return (
    <Paper className='conversation-list-container' elevation={0}>
      <Box className='search-container'>
        <TextField
          fullWidth
          placeholder='Pesquisar conversas...'
          variant='outlined'
          size='small'
          value={searchTerm}
          onChange={handleSearchChange}
          InputProps={{
            startAdornment: (
              <InputAdornment position='start'>
                <SearchIcon />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      <List className='conversations-list'>
        {filteredConversations.length === 0 ? (
          <Box className='no-conversations'>
            <PersonIcon className='no-conversations-icon' />
            <Typography variant='body2' color='textSecondary'>
              {searchTerm
                ? 'Nenhuma conversa encontrada'
                : 'Nenhuma conversa disponível'}
            </Typography>
          </Box>
        ) : (
          filteredConversations.map((conversation, index) => (
            <React.Fragment key={conversation.id || index}>
              <ListItem
                button
                selected={selectedConversation?.id === conversation.id}
                onClick={() => onSelectConversation(conversation)}
                className={`conversation-item ${
                  selectedConversation?.id === conversation.id ? 'selected' : ''
                } ${conversation.unreadCount > 0 ? 'unread' : ''}`}
              >
                <ListItemAvatar>
                  <Badge
                    badgeContent={
                      conversation.unreadCount > 0
                        ? conversation.unreadCount
                        : null
                    }
                    color='primary'
                    className='conversation-badge'
                  >
                    <Avatar
                      className='conversation-avatar'
                      style={{
                        backgroundColor: getContactColor(
                          conversation.contact?.name
                        ),
                        color: 'white',
                      }}
                    >
                      {conversation.contact?.avatar ? (
                        <img
                          src={conversation.contact.avatar}
                          alt={conversation.contact.name}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                          }}
                        />
                      ) : (
                        getContactInitials(conversation.contact?.name)
                      )}
                    </Avatar>
                  </Badge>
                </ListItemAvatar>

                <ListItemText
                  primary={
                    <Box className='conversation-header'>
                      <Typography
                        variant='subtitle2'
                        className={`conversation-name ${
                          conversation.unreadCount > 0 ? 'unread-name' : ''
                        }`}
                        noWrap
                      >
                        {conversation.contact?.name ||
                          conversation.contact?.number ||
                          'Contato desconhecido'}
                      </Typography>
                      <Box className='conversation-time'>
                        <Typography variant='caption' color='textSecondary'>
                          {formatMessageTime(
                            conversation.lastMessage?.timestamp
                          )}
                        </Typography>
                      </Box>
                    </Box>
                  }
                  secondary={
                    <Box className='conversation-preview'>
                      <Box className='message-preview'>
                        {conversation.lastMessage?.isFromMe && (
                          <Box className='message-status'>
                            {getMessageStatusIcon(
                              conversation.lastMessage.status
                            )}
                          </Box>
                        )}
                        <Typography
                          variant='body2'
                          color='textSecondary'
                          className={`preview-text ${
                            conversation.unreadCount > 0 ? 'unread-preview' : ''
                          }`}
                          noWrap
                        >
                          {conversation.lastMessage?.type === 'image'
                            ? '📷 Imagem'
                            : conversation.lastMessage?.type === 'audio'
                              ? '🎵 Áudio'
                              : conversation.lastMessage?.type === 'video'
                                ? '🎥 Vídeo'
                                : conversation.lastMessage?.type === 'document'
                                  ? '📄 Documento'
                                  : truncateMessage(
                                      conversation.lastMessage?.content
                                    )}
                        </Typography>
                      </Box>
                      {conversation.tags && conversation.tags.length > 0 && (
                        <Box className='conversation-tags'>
                          {conversation.tags
                            .slice(0, 2)
                            .map((tag, tagIndex) => (
                              <Chip
                                key={tagIndex}
                                label={tag}
                                size='small'
                                className='conversation-tag'
                              />
                            ))}
                          {conversation.tags.length > 2 && (
                            <Typography variant='caption' color='textSecondary'>
                              +{conversation.tags.length - 2}
                            </Typography>
                          )}
                        </Box>
                      )}
                    </Box>
                  }
                />
              </ListItem>
              {index < filteredConversations.length - 1 && <Divider />}
            </React.Fragment>
          ))
        )}
      </List>
    </Paper>
  );
};

export default ConversationList;
