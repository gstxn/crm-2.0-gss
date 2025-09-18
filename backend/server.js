const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('./config/database');
const path = require('path');
const { apiLimiter, loginLimiter } = require('./middleware/rateLimiter');

// Carregar variáveis de ambiente
dotenv.config();

// Flag para habilitar ou desabilitar rotas administrativas (por padrão habilitado)
const ADMIN_ENABLED = process.env.ADMIN_ENABLED !== 'false';
// Flag para habilitar ou desabilitar o módulo Kanban (por padrão habilitado)
const KANBAN_ENABLED = process.env.KANBAN_ENABLED !== 'false';

// Conectar ao banco de dados
if (process.env.NODE_ENV !== 'test') {
  connectDB();
} else {
  console.log('MongoDB connection disabled for test environment');
}

// Inicializar o app Express
const app = express();

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: [process.env.FRONTEND_URL || 'http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 200
}));

// Rate limiting middleware (temporarily disabled)
// app.use('/api/', apiLimiter);
// app.use('/api/auth/login', loginLimiter);

// Pasta para uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Rotas
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/medicos', require('./routes/medicoRoutes'));
app.use('/api/clientes', require('./routes/clienteRoutes'));
app.use('/api/clientes', require('./routes/importacaoRoutes')); // Rotas para importação e sincronização de clientes
app.use('/api/oportunidades', require('./routes/oportunidadeRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/tasks', require('./routes/taskRoutes'));
app.use('/api/mensagens', require('./routes/mensagemRoutes'));
app.use('/api/rate-limit', require('./routes/rateLimitRoutes'));
app.use('/api', require('./routes/utilsRoutes')); // Rotas para especialidades, estados e cidades
app.use('/api/filters', require('./routes/filtersRoutes')); // Rotas para filtros

// Rotas do módulo Médicos Disparo
app.use('/api/medicos-disparo', require('./routes/medicoDisparo'));
app.use('/api/disparo', require('./routes/disparo'));
app.use('/api/templates', require('./routes/templateRoutes'));
app.use('/api/configuracoes', require('./routes/configuracaoDisparoRoutes'));

// Rotas do WhatsApp
app.use('/api/whatsapp', require('./routes/whatsappRoutes'));
app.use('/api/whatsapp-reports', require('./routes/whatsappReportsRoutes'));

// Kanban routes (v1) com middleware de feature flag
const kanbanFlagMiddleware = require('./middleware/kanbanFlagMiddleware');
app.use('/api/kanban/v1', kanbanFlagMiddleware, require('./routes/kanbanRoutes'));

// Rotas administrativas
if (ADMIN_ENABLED) {
  app.use('/api/admin/auth', require('./routes/admin/authRoutes'));
  app.use('/api/admin/users', require('./routes/admin/userRoutes'));
  app.use('/api/admin/taxonomias', require('./routes/admin/taxonomiaRoutes'));
  app.use('/api/admin/configuracoes', require('./routes/admin/configuracaoRoutes'));
  app.use('/api/admin/logs', require('./routes/admin/auditLogRoutes'));
  app.use('/api/admin/notificacoes', require('./routes/admin/notificationRoutes'));
  app.use('/api/admin/relatorios', require('./routes/admin/relatorioRoutes'));
}

// Rota básica para teste
app.get('/', (req, res) => {
  res.send('API está funcionando!');
});

// Tratamento de erros para rotas não encontradas
app.use((req, res, next) => {
  const error = new Error(`Não encontrado - ${req.originalUrl}`);
  res.status(404);
  next(error);
});

// Middleware de tratamento de erros
app.use((err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode);
  res.json({
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
});

// Definir porta e iniciar o servidor
const PORT = process.env.PORT || 5000;

// Inicializar WhatsApp Service automaticamente
const WhatsAppService = require('./services/whatsappService');
const whatsappService = new WhatsAppService();

// Exportar instância do WhatsApp para uso em outras partes da aplicação
app.locals.whatsappService = whatsappService;

// Inicia servidor apenas quando este arquivo é executado diretamente (evita conflito em testes)
if (require.main === module && process.env.NODE_ENV !== 'production') {
  app.listen(PORT, async () => {
    console.log(`Servidor rodando em modo ${process.env.NODE_ENV} na porta ${PORT}`);
    
    // Inicializar WhatsApp automaticamente
    try {
      console.log('Inicializando WhatsApp...');
      await whatsappService.initialize();
      console.log('WhatsApp inicializado com sucesso!');
    } catch (error) {
      console.error('Erro ao inicializar WhatsApp:', error.message);
    }
  });
}

// Exportar o app para Vercel
module.exports = app;