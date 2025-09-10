import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Snackbar,
  CircularProgress,
  IconButton,
  Tooltip,
  Badge,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material';
import {
  WhatsApp,
  Send,
  Refresh,
  QrCode,
  Message,
  Reply,
  CheckCircle,
  Error,
  Schedule,
  Person,
  Analytics,
  Pause,
  PlayArrow,
  Stop,
  Clear
} from '@mui/icons-material';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const WhatsAppDashboard = () => {
  const [whatsappStatus, setWhatsappStatus] = useState({
    isReady: false,
    hasQRCode: false,
    qrCode: null
  });
  const [queueStats, setQueueStats] = useState({
    whatsapp: { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 },
    bulk: { waiting: 0, active: 0, completed: 0, failed: 0 }
  });
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [selectedTab, setSelectedTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
  const [qrDialog, setQrDialog] = useState(false);
  const [replyDialog, setReplyDialog] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [bulkDispatchDialog, setBulkDispatchDialog] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [dispatchFilters, setDispatchFilters] = useState({
    especialidade: '',
    cidade: '',
    estado: '',
    status: ''
  });

  useEffect(() => {
    loadInitialData();
    const interval = setInterval(() => {
      loadWhatsAppStatus();
      loadQueueStats();
      loadUnreadMessages();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const loadInitialData = async () => {
    await Promise.all([
      loadWhatsAppStatus(),
      loadQueueStats(),
      loadUnreadMessages(),
      loadConversations(),
      loadTemplates()
    ]);
  };

  const loadWhatsAppStatus = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/whatsapp/status', {
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      if (data.success) {
        setWhatsappStatus(data);
      }
    } catch (error) {
      console.error('Error loading WhatsApp status:', error);
    }
  };

  const loadQueueStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/whatsapp/queue-stats', {
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      if (data.success) {
        setQueueStats(data.stats);
      }
    } catch (error) {
      console.error('Error loading queue stats:', error);
    }
  };

  const loadUnreadMessages = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/whatsapp/chats', {
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      if (data.success) {
        setMessages(data.chats || []);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const loadConversations = async () => {
    try {
      const response = await fetch('/api/whatsapp/chats', {
        credentials: 'include'
      });
      const data = await response.json();
      if (data.success) {
        setConversations(data.chats || []);
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    }
  };

  const loadTemplates = async () => {
    try {
      const response = await fetch('/api/templates', {
        credentials: 'include'
      });
      const data = await response.json();
      if (data.success) {
        setTemplates(data.templates || []);
      }
    } catch (error) {
      console.error('Error loading templates:', error);
    }
  };

  const initializeWhatsApp = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/whatsapp/initialize', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      
      if (data.success) {
        mostrarSnackbar('WhatsApp inicializado com sucesso!', 'success');
        setQrDialog(true);
        // Aguardar um pouco e verificar se há QR code
        setTimeout(loadWhatsAppStatus, 2000);
      } else {
        mostrarSnackbar(data.message || 'Erro ao inicializar WhatsApp', 'error');
      }
    } catch (error) {
      mostrarSnackbar('Erro ao inicializar WhatsApp', 'error');
    } finally {
      setLoading(false);
    }
  };

  const disconnectWhatsApp = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/whatsapp/disconnect', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      
      if (data.success) {
        mostrarSnackbar('WhatsApp desconectado com sucesso!', 'success');
        setWhatsappStatus({ isReady: false, hasQRCode: false, qrCode: null });
      } else {
        mostrarSnackbar(data.message || 'Erro ao desconectar WhatsApp', 'error');
      }
    } catch (error) {
      mostrarSnackbar('Erro ao desconectar WhatsApp', 'error');
    } finally {
      setLoading(false);
    }
  };

  const startBulkDispatch = async () => {
    if (!selectedTemplate) {
      mostrarSnackbar('Selecione um template', 'warning');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/whatsapp/bulk-dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          templateId: selectedTemplate,
          filters: dispatchFilters,
          options: {
            delay: 3000,
            maxContacts: 1000
          }
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        mostrarSnackbar(`Disparo iniciado para ${data.totalContacts} contatos!`, 'success');
        setBulkDispatchDialog(false);
        loadQueueStats();
      } else {
        mostrarSnackbar(data.message || 'Erro ao iniciar disparo', 'error');
      }
    } catch (error) {
      mostrarSnackbar('Erro ao iniciar disparo', 'error');
    } finally {
      setLoading(false);
    }
  };

  const replyToMessage = async () => {
    if (!replyText.trim()) {
      mostrarSnackbar('Digite uma resposta', 'warning');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/whatsapp/send-message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          phone: selectedMessage.from,
          message: replyText
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        mostrarSnackbar('Resposta enviada com sucesso!', 'success');
        setReplyDialog(false);
        setReplyText('');
        loadUnreadMessages();
      } else {
        mostrarSnackbar(data.message || 'Erro ao enviar resposta', 'error');
      }
    } catch (error) {
      mostrarSnackbar('Erro ao enviar resposta', 'error');
    } finally {
      setLoading(false);
    }
  };

  const pauseQueue = async (queueType) => {
    try {
      const response = await fetch(`/api/whatsapp/queue/${queueType}/pause`, {
        method: 'POST',
        credentials: 'include'
      });
      const data = await response.json();
      
      if (data.success) {
        mostrarSnackbar(`Fila ${queueType} pausada`, 'info');
        loadQueueStats();
      }
    } catch (error) {
      mostrarSnackbar('Erro ao pausar fila', 'error');
    }
  };

  const resumeQueue = async (queueType) => {
    try {
      const response = await fetch(`/api/whatsapp/queue/${queueType}/resume`, {
        method: 'POST',
        credentials: 'include'
      });
      const data = await response.json();
      
      if (data.success) {
        mostrarSnackbar(`Fila ${queueType} retomada`, 'info');
        loadQueueStats();
      }
    } catch (error) {
      mostrarSnackbar('Erro ao retomar fila', 'error');
    }
  };

  const clearQueue = async (queueType, state = 'completed') => {
    try {
      const response = await fetch(`/api/whatsapp/queue/${queueType}/clear?state=${state}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      const data = await response.json();
      
      if (data.success) {
        mostrarSnackbar(`Fila ${queueType} limpa`, 'info');
        loadQueueStats();
      }
    } catch (error) {
      mostrarSnackbar('Erro ao limpar fila', 'error');
    }
  };

  const mostrarSnackbar = (message, severity = 'info') => {
    setSnackbar({ open: true, message, severity });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'enviado': return 'success';
      case 'falha': return 'error';
      case 'pendente': return 'warning';
      default: return 'default';
    }
  };

  const StatusCard = ({ title, value, icon, color = 'primary' }) => (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography color="textSecondary" gutterBottom variant="body2">
              {title}
            </Typography>
            <Typography variant="h4" component="div">
              {value}
            </Typography>
          </Box>
          <Box color={`${color}.main`}>
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );

  return (
    <Box sx={{ flexGrow: 1, p: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Dashboard WhatsApp
        </Typography>
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            onClick={loadInitialData}
            disabled={loading}
          >
            Atualizar
          </Button>
          {whatsappStatus.isReady ? (
            <Button
              variant="outlined"
              color="error"
              startIcon={<Stop />}
              onClick={disconnectWhatsApp}
              disabled={loading}
            >
              Desconectar
            </Button>
          ) : (
            <Button
              variant="contained"
              startIcon={<WhatsApp />}
              onClick={initializeWhatsApp}
              disabled={loading}
            >
              {loading ? <CircularProgress size={20} /> : 'Conectar WhatsApp'}
            </Button>
          )}
        </Box>
      </Box>

      {/* Status Cards */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} sm={6} md={3}>
          <StatusCard
            title="Status WhatsApp"
            value={whatsappStatus.isReady ? 'Conectado' : 'Desconectado'}
            icon={<WhatsApp />}
            color={whatsappStatus.isReady ? 'success' : 'error'}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatusCard
            title="Fila de Mensagens"
            value={queueStats.whatsapp.waiting + queueStats.whatsapp.active}
            icon={<Schedule />}
            color="warning"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatusCard
            title="Enviadas Hoje"
            value={queueStats.whatsapp.completed}
            icon={<CheckCircle />}
            color="success"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatusCard
            title="Falhas"
            value={queueStats.whatsapp.failed}
            icon={<Error />}
            color="error"
          />
        </Grid>
      </Grid>

      {/* WhatsApp Status Alert */}
      {!whatsappStatus.isReady && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          WhatsApp não está conectado. Clique em "Conectar WhatsApp" para inicializar.
        </Alert>
      )}

      {/* Main Content */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={selectedTab} onChange={(e, newValue) => setSelectedTab(newValue)}>
            <Tab label="Conversas" icon={<Message />} />
            <Tab label="Filas" icon={<Schedule />} />
            <Tab label="Disparos" icon={<Send />} />
          </Tabs>
        </Box>

        {/* Tab Content */}
        {selectedTab === 0 && (
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Conversas Recentes
            </Typography>
            <List>
              {conversations.map((chat, index) => (
                <React.Fragment key={chat.id}>
                  <ListItem
                    secondaryAction={
                      <Box display="flex" gap={1}>
                        <Chip
                          label={chat.unreadCount || 0}
                          size="small"
                          color={chat.unreadCount > 0 ? 'primary' : 'default'}
                        />
                        <IconButton
                          onClick={() => {
                            setSelectedMessage(chat);
                            setReplyDialog(true);
                          }}
                        >
                          <Reply />
                        </IconButton>
                      </Box>
                    }
                  >
                    <ListItemAvatar>
                      <Avatar>
                        <Person />
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={chat.name || 'Contato'}
                      secondary={chat.lastMessage?.body || 'Sem mensagens'}
                    />
                  </ListItem>
                  {index < conversations.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          </CardContent>
        )}

        {selectedTab === 1 && (
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Status das Filas
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                      <Typography variant="h6">Fila WhatsApp</Typography>
                      <Box display="flex" gap={1}>
                        <IconButton onClick={() => pauseQueue('whatsapp')}>
                          <Pause />
                        </IconButton>
                        <IconButton onClick={() => resumeQueue('whatsapp')}>
                          <PlayArrow />
                        </IconButton>
                        <IconButton onClick={() => clearQueue('whatsapp', 'completed')}>
                          <Clear />
                        </IconButton>
                      </Box>
                    </Box>
                    <Grid container spacing={2}>
                      <Grid item xs={6}>
                        <Typography variant="body2" color="textSecondary">Aguardando</Typography>
                        <Typography variant="h6">{queueStats.whatsapp.waiting}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="body2" color="textSecondary">Processando</Typography>
                        <Typography variant="h6">{queueStats.whatsapp.active}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="body2" color="textSecondary">Concluídas</Typography>
                        <Typography variant="h6">{queueStats.whatsapp.completed}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="body2" color="textSecondary">Falhas</Typography>
                        <Typography variant="h6">{queueStats.whatsapp.failed}</Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                      <Typography variant="h6">Fila Disparo em Massa</Typography>
                      <Box display="flex" gap={1}>
                        <IconButton onClick={() => pauseQueue('bulk')}>
                          <Pause />
                        </IconButton>
                        <IconButton onClick={() => resumeQueue('bulk')}>
                          <PlayArrow />
                        </IconButton>
                        <IconButton onClick={() => clearQueue('bulk', 'completed')}>
                          <Clear />
                        </IconButton>
                      </Box>
                    </Box>
                    <Grid container spacing={2}>
                      <Grid item xs={6}>
                        <Typography variant="body2" color="textSecondary">Aguardando</Typography>
                        <Typography variant="h6">{queueStats.bulk.waiting}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="body2" color="textSecondary">Processando</Typography>
                        <Typography variant="h6">{queueStats.bulk.active}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="body2" color="textSecondary">Concluídas</Typography>
                        <Typography variant="h6">{queueStats.bulk.completed}</Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="body2" color="textSecondary">Falhas</Typography>
                        <Typography variant="h6">{queueStats.bulk.failed}</Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </CardContent>
        )}

        {selectedTab === 2 && (
          <CardContent>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
              <Typography variant="h6">
                Disparos em Massa
              </Typography>
              <Button
                variant="contained"
                startIcon={<Send />}
                onClick={() => setBulkDispatchDialog(true)}
                disabled={!whatsappStatus.isReady}
              >
                Novo Disparo
              </Button>
            </Box>
            
            <Alert severity="info">
              Configure filtros e selecione um template para iniciar um disparo em massa.
            </Alert>
          </CardContent>
        )}
      </Card>

      {/* QR Code Dialog */}
      <Dialog open={qrDialog} onClose={() => setQrDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={1}>
            <QrCode />
            Conectar WhatsApp
          </Box>
        </DialogTitle>
        <DialogContent>
          {whatsappStatus.hasQRCode && whatsappStatus.qrCode ? (
            <Box textAlign="center" p={2}>
              <Typography variant="body1" gutterBottom>
                Escaneie o QR Code com seu WhatsApp:
              </Typography>
              <Box
                component="img"
                src={`data:image/png;base64,${whatsappStatus.qrCode}`}
                alt="QR Code"
                sx={{ maxWidth: '100%', height: 'auto' }}
              />
            </Box>
          ) : whatsappStatus.isReady ? (
            <Box textAlign="center" p={2}>
              <CheckCircle color="success" sx={{ fontSize: 64, mb: 2 }} />
              <Typography variant="h6" color="success.main">
                WhatsApp Conectado com Sucesso!
              </Typography>
            </Box>
          ) : (
            <Box textAlign="center" p={2}>
              <CircularProgress sx={{ mb: 2 }} />
              <Typography variant="body1">
                Inicializando WhatsApp...
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQrDialog(false)}>Fechar</Button>
          <Button onClick={loadWhatsAppStatus} startIcon={<Refresh />}>
            Atualizar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reply Dialog */}
      <Dialog open={replyDialog} onClose={() => setReplyDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Responder Mensagem</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Sua resposta"
            fullWidth
            multiline
            rows={4}
            variant="outlined"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReplyDialog(false)}>Cancelar</Button>
          <Button onClick={replyToMessage} variant="contained" disabled={loading}>
            {loading ? <CircularProgress size={20} /> : 'Enviar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Dispatch Dialog */}
      <Dialog open={bulkDispatchDialog} onClose={() => setBulkDispatchDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Novo Disparo em Massa</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Template</InputLabel>
                <Select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  label="Template"
                >
                  {templates.map((template) => (
                    <MenuItem key={template._id} value={template._id}>
                      {template.nome}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Especialidade"
                value={dispatchFilters.especialidade}
                onChange={(e) => setDispatchFilters(prev => ({ ...prev, especialidade: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Cidade"
                value={dispatchFilters.cidade}
                onChange={(e) => setDispatchFilters(prev => ({ ...prev, cidade: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Estado"
                value={dispatchFilters.estado}
                onChange={(e) => setDispatchFilters(prev => ({ ...prev, estado: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={dispatchFilters.status}
                  onChange={(e) => setDispatchFilters(prev => ({ ...prev, status: e.target.value }))}
                  label="Status"
                >
                  <MenuItem value="">Todos</MenuItem>
                  <MenuItem value="pendente">Pendente</MenuItem>
                  <MenuItem value="falha">Falha</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkDispatchDialog(false)}>Cancelar</Button>
          <Button onClick={startBulkDispatch} variant="contained" disabled={loading}>
            {loading ? <CircularProgress size={20} /> : 'Iniciar Disparo'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
      >
        <Alert
          onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default WhatsAppDashboard;