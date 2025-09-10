import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Chip,
  Alert,
  Snackbar,
  Divider,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction
} from '@mui/material';
import {
  Settings as SettingsIcon,
  Message as MessageIcon,
  Schedule as ScheduleIcon,
  Save as SaveIcon,
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Preview as PreviewIcon,
  WhatsApp as WhatsAppIcon,
  Email as EmailIcon,
  Sms as SmsIcon,
  Send as SendIcon,
  PlayArrow as PlayArrowIcon
} from '@mui/icons-material';
import api from '../services/api';

const ConfiguracaoDisparo = () => {
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  
  // Estados para configurações gerais
  const [configuracoes, setConfiguracoes] = useState({
    horario_inicio: '08:00',
    horario_fim: '18:00',
    intervalo_envio: 30, // segundos
    max_envios_dia: 1000,
    dias_semana: ['segunda', 'terca', 'quarta', 'quinta', 'sexta'],
    ativo: true,
    canal_preferido: 'whatsapp'
  });

  // Estados para templates
  const [templates, setTemplates] = useState([]);
  const [templateSelecionado, setTemplateSelecionado] = useState(null);
  const [dialogTemplate, setDialogTemplate] = useState(false);
  const [formTemplate, setFormTemplate] = useState({
    nome: '',
    tipo: 'whatsapp',
    assunto: '',
    conteudo: '',
    variaveis: [],
    ativo: true
  });

  // Estados para envio de disparos
  const [templateDisparo, setTemplateDisparo] = useState('');
  const [enviandoDisparo, setEnviandoDisparo] = useState(false);
  const [statusDisparo, setStatusDisparo] = useState(null);

  // Carregar dados iniciais
  useEffect(() => {
    carregarConfiguracoes();
    carregarTemplates();
  }, []);

  const carregarConfiguracoes = async () => {
    try {
      setLoading(true);
      const response = await api.get('/configuracoes/disparo');
      setConfiguracoes(response.data);
    } catch (error) {
      console.error('Erro ao carregar configurações:', error);
      mostrarSnackbar('Erro ao carregar configurações', 'error');
    } finally {
      setLoading(false);
    }
  };

  const carregarTemplates = async () => {
    try {
      const response = await api.get('/templates/disparo');
      setTemplates(response.data);
    } catch (error) {
      console.error('Erro ao carregar templates:', error);
      mostrarSnackbar('Erro ao carregar templates', 'error');
    }
  };

  const salvarConfiguracoes = async () => {
    try {
      setLoading(true);
      await api.post('/configuracoes/disparo', configuracoes);
      mostrarSnackbar('Configurações salvas com sucesso!', 'success');
    } catch (error) {
      console.error('Erro ao salvar configurações:', error);
      mostrarSnackbar('Erro ao salvar configurações', 'error');
    } finally {
      setLoading(false);
    }
  };

  const salvarTemplate = async () => {
    try {
      setLoading(true);
      if (templateSelecionado) {
        await api.put(`/templates/disparo/${templateSelecionado.id}`, formTemplate);
        mostrarSnackbar('Template atualizado com sucesso!', 'success');
      } else {
        await api.post('/templates/disparo', formTemplate);
        mostrarSnackbar('Template criado com sucesso!', 'success');
      }
      setDialogTemplate(false);
      carregarTemplates();
      resetFormTemplate();
    } catch (error) {
      console.error('Erro ao salvar template:', error);
      mostrarSnackbar('Erro ao salvar template', 'error');
    } finally {
      setLoading(false);
    }
  };

  const excluirTemplate = async (id) => {
    if (!window.confirm('Tem certeza que deseja excluir este template?')) return;
    
    try {
      await api.delete(`/templates/disparo/${id}`);
      mostrarSnackbar('Template excluído com sucesso!', 'success');
      carregarTemplates();
    } catch (error) {
      console.error('Erro ao excluir template:', error);
      mostrarSnackbar('Erro ao excluir template', 'error');
    }
  };

  const mostrarSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const resetFormTemplate = () => {
    setFormTemplate({
      nome: '',
      tipo: 'whatsapp',
      assunto: '',
      conteudo: '',
      variaveis: [],
      ativo: true
    });
    setTemplateSelecionado(null);
  };

  const editarTemplate = (template) => {
    setTemplateSelecionado(template);
    setFormTemplate({ ...template });
    setDialogTemplate(true);
  };

  const adicionarVariavel = (variavel) => {
    if (variavel && !formTemplate.variaveis.includes(variavel)) {
      setFormTemplate({
        ...formTemplate,
        variaveis: [...formTemplate.variaveis, variavel]
      });
    }
  };

  const removerVariavel = (variavel) => {
    setFormTemplate({
      ...formTemplate,
      variaveis: formTemplate.variaveis.filter(v => v !== variavel)
    });
  };

  const getIconeCanal = (tipo) => {
    switch (tipo) {
      case 'whatsapp': return <WhatsAppIcon />;
      case 'email': return <EmailIcon />;
      case 'sms': return <SmsIcon />;
      default: return <MessageIcon />;
    }
  };

  const enviarDisparo = async () => {
    if (!templateDisparo) {
      mostrarSnackbar('Selecione um template para enviar', 'warning');
      return;
    }

    setEnviandoDisparo(true);
    setStatusDisparo('Iniciando disparo...');

    try {
      const response = await api.post('/disparo/enviar', {
        templateId: templateDisparo,
        configuracoes: configuracoes
      });

      setStatusDisparo(`Disparo iniciado com sucesso! ID: ${response.data.disparoId}`);
      mostrarSnackbar('Disparo iniciado com sucesso!', 'success');
    } catch (error) {
      console.error('Erro ao enviar disparo:', error);
      setStatusDisparo('Erro ao iniciar disparo');
      mostrarSnackbar('Erro ao iniciar disparo', 'error');
    } finally {
      setEnviandoDisparo(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: 2,
        p: 3,
        mb: 3,
        color: 'white'
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <SettingsIcon sx={{ fontSize: 32 }} />
          <Box>
            <Typography variant="h4" component="h1" sx={{ fontWeight: 'bold', mb: 1 }}>
              Configuração de Disparo
            </Typography>
            <Typography variant="body1" sx={{ opacity: 0.9 }}>
              Configure templates de mensagem e parâmetros de envio
            </Typography>
          </Box>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* Configurações Gerais */}
        <Grid item xs={12} md={6}>
          <Card sx={{ 
            background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            borderRadius: 2
          }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                <ScheduleIcon sx={{ color: 'primary.main' }} />
                <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                  Configurações de Horário
                </Typography>
              </Box>

              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <TextField
                    fullWidth
                    label="Horário Início"
                    type="time"
                    value={configuracoes.horario_inicio}
                    onChange={(e) => setConfiguracoes({...configuracoes, horario_inicio: e.target.value})}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    fullWidth
                    label="Horário Fim"
                    type="time"
                    value={configuracoes.horario_fim}
                    onChange={(e) => setConfiguracoes({...configuracoes, horario_fim: e.target.value})}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    fullWidth
                    label="Intervalo (segundos)"
                    type="number"
                    value={configuracoes.intervalo_envio}
                    onChange={(e) => setConfiguracoes({...configuracoes, intervalo_envio: parseInt(e.target.value)})}
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    fullWidth
                    label="Máx. Envios/Dia"
                    type="number"
                    value={configuracoes.max_envios_dia}
                    onChange={(e) => setConfiguracoes({...configuracoes, max_envios_dia: parseInt(e.target.value)})}
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Canal Preferido</InputLabel>
                    <Select
                      value={configuracoes.canal_preferido}
                      onChange={(e) => setConfiguracoes({...configuracoes, canal_preferido: e.target.value})}
                    >
                      <MenuItem value="whatsapp">WhatsApp</MenuItem>
                      <MenuItem value="email">E-mail</MenuItem>
                      <MenuItem value="sms">SMS</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={configuracoes.ativo}
                        onChange={(e) => setConfiguracoes({...configuracoes, ativo: e.target.checked})}
                      />
                    }
                    label="Disparo Ativo"
                  />
                </Grid>
              </Grid>

              <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="contained"
                  startIcon={<SaveIcon />}
                  onClick={salvarConfiguracoes}
                  disabled={loading}
                  sx={{
                    background: 'linear-gradient(45deg, #2196F3 30%, #21CBF3 90%)',
                    boxShadow: '0 3px 5px 2px rgba(33, 203, 243, .3)'
                  }}
                >
                  Salvar Configurações
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Templates de Mensagem */}
        <Grid item xs={12} md={6}>
          <Card sx={{ 
            background: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            borderRadius: 2
          }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <MessageIcon sx={{ color: 'primary.main' }} />
                  <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                    Templates de Mensagem
                  </Typography>
                </Box>
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={() => {
                    resetFormTemplate();
                    setDialogTemplate(true);
                  }}
                  size="small"
                  sx={{
                    background: 'linear-gradient(45deg, #FF6B6B 30%, #FF8E53 90%)',
                    boxShadow: '0 3px 5px 2px rgba(255, 105, 135, .3)'
                  }}
                >
                  Novo Template
                </Button>
              </Box>

              <List>
                {templates.map((template) => (
                  <ListItem key={template.id} sx={{ 
                    bgcolor: 'rgba(255,255,255,0.7)', 
                    borderRadius: 1, 
                    mb: 1 
                  }}>
                    <Box sx={{ mr: 2 }}>
                      {getIconeCanal(template.tipo)}
                    </Box>
                    <ListItemText
                      primary={template.nome}
                      secondary={`${template.tipo.toUpperCase()} • ${template.conteudo.substring(0, 50)}...`}
                    />
                    <ListItemSecondaryAction>
                      <IconButton
                        size="small"
                        onClick={() => editarTemplate(template)}
                        sx={{ mr: 1 }}
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => excluirTemplate(template.id)}
                        color="error"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                ))}
              </List>

              {templates.length === 0 && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  Nenhum template cadastrado. Clique em "Novo Template" para começar.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Seção de Envio de Disparos */}
        <Grid item xs={12}>
          <Card sx={{ 
            background: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            borderRadius: 2
          }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                <SendIcon sx={{ color: 'primary.main' }} />
                <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                  Enviar Disparos
                </Typography>
              </Box>

              <Grid container spacing={3} alignItems="center">
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Selecionar Template</InputLabel>
                    <Select
                      value={templateDisparo}
                      onChange={(e) => setTemplateDisparo(e.target.value)}
                      disabled={enviandoDisparo}
                    >
                      {templates.filter(t => t.ativo).map((template) => (
                        <MenuItem key={template.id} value={template.id}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            {getIconeCanal(template.tipo)}
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                                {template.nome}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {template.tipo.toUpperCase()} • {template.conteudo.substring(0, 30)}...
                              </Typography>
                            </Box>
                          </Box>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} md={3}>
                  <Button
                    variant="contained"
                    startIcon={enviandoDisparo ? <PlayArrowIcon /> : <SendIcon />}
                    onClick={enviarDisparo}
                    disabled={enviandoDisparo || !templateDisparo}
                    fullWidth
                    sx={{
                      background: enviandoDisparo 
                        ? 'linear-gradient(45deg, #FF9800 30%, #FF5722 90%)'
                        : 'linear-gradient(45deg, #4CAF50 30%, #45a049 90%)',
                      boxShadow: '0 3px 5px 2px rgba(76, 175, 80, .3)',
                      '&:disabled': {
                        background: 'linear-gradient(45deg, #9E9E9E 30%, #757575 90%)'
                      }
                    }}
                  >
                    {enviandoDisparo ? 'Enviando...' : 'Enviar Disparo'}
                  </Button>
                </Grid>

                <Grid item xs={12} md={3}>
                  {statusDisparo && (
                    <Alert 
                      severity={statusDisparo.includes('sucesso') ? 'success' : statusDisparo.includes('Erro') ? 'error' : 'info'}
                      sx={{ fontSize: '0.875rem' }}
                    >
                      {statusDisparo}
                    </Alert>
                  )}
                </Grid>
              </Grid>

              {templateDisparo && (
                <Box sx={{ mt: 3, p: 2, bgcolor: 'rgba(255,255,255,0.7)', borderRadius: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 1 }}>
                    Preview do Template Selecionado:
                  </Typography>
                  {(() => {
                    const template = templates.find(t => t.id === templateDisparo);
                    return template ? (
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          <strong>Nome:</strong> {template.nome} | <strong>Tipo:</strong> {template.tipo.toUpperCase()}
                        </Typography>
                        {template.assunto && (
                          <Typography variant="body2" sx={{ mt: 1 }}>
                            <strong>Assunto:</strong> {template.assunto}
                          </Typography>
                        )}
                        <Typography variant="body2" sx={{ mt: 1, fontStyle: 'italic' }}>
                          {template.conteudo}
                        </Typography>
                        {template.variaveis.length > 0 && (
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="caption" color="text.secondary">
                              Variáveis: {template.variaveis.map(v => `{${v}}`).join(', ')}
                            </Typography>
                          </Box>
                        )}
                      </Box>
                    ) : null;
                  })()} 
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Dialog para Template */}
      <Dialog open={dialogTemplate} onClose={() => setDialogTemplate(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {templateSelecionado ? 'Editar Template' : 'Novo Template'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Nome do Template"
                value={formTemplate.nome}
                onChange={(e) => setFormTemplate({...formTemplate, nome: e.target.value})}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Tipo de Canal</InputLabel>
                <Select
                  value={formTemplate.tipo}
                  onChange={(e) => setFormTemplate({...formTemplate, tipo: e.target.value})}
                >
                  <MenuItem value="whatsapp">WhatsApp</MenuItem>
                  <MenuItem value="email">E-mail</MenuItem>
                  <MenuItem value="sms">SMS</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            {formTemplate.tipo === 'email' && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Assunto"
                  value={formTemplate.assunto}
                  onChange={(e) => setFormTemplate({...formTemplate, assunto: e.target.value})}
                />
              </Grid>
            )}
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={6}
                label="Conteúdo da Mensagem"
                value={formTemplate.conteudo}
                onChange={(e) => setFormTemplate({...formTemplate, conteudo: e.target.value})}
                helperText="Use {{variavel}} para inserir variáveis dinâmicas"
              />
            </Grid>
            <Grid item xs={12}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Variáveis Disponíveis:</Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {formTemplate.variaveis.map((variavel) => (
                  <Chip
                    key={variavel}
                    label={`{{${variavel}}}`}
                    onDelete={() => removerVariavel(variavel)}
                    size="small"
                  />
                ))}
              </Box>
              <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {['nome', 'empresa', 'remetente', 'especialidade', 'cidade', 'telefone'].map((sugestao) => (
                  <Button
                    key={sugestao}
                    size="small"
                    variant="outlined"
                    onClick={() => adicionarVariavel(sugestao)}
                    disabled={formTemplate.variaveis.includes(sugestao)}
                  >
                    + {sugestao}
                  </Button>
                ))}
              </Box>
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formTemplate.ativo}
                    onChange={(e) => setFormTemplate({...formTemplate, ativo: e.target.checked})}
                  />
                }
                label="Template Ativo"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogTemplate(false)}>Cancelar</Button>
          <Button
            variant="contained"
            onClick={salvarTemplate}
            disabled={loading || !formTemplate.nome || !formTemplate.conteudo}
          >
            {templateSelecionado ? 'Atualizar' : 'Criar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({...snackbar, open: false})}
      >
        <Alert
          onClose={() => setSnackbar({...snackbar, open: false})}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ConfiguracaoDisparo;