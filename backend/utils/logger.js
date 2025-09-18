const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Criar diretório de logs se não existir
const logDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Formato personalizado para logs
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.prettyPrint()
);

// Formato para console (desenvolvimento)
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss'
  }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let msg = `${timestamp} [${level}]: ${message}`;
    if (Object.keys(meta).length > 0) {
      msg += ` ${JSON.stringify(meta, null, 2)}`;
    }
    return msg;
  })
);

// Configuração dos transportes
const transports = [
  // Arquivo para todos os logs
  new winston.transports.File({
    filename: path.join(logDir, 'app.log'),
    level: 'info',
    format: logFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    tailable: true
  }),

  // Arquivo específico para erros
  new winston.transports.File({
    filename: path.join(logDir, 'error.log'),
    level: 'error',
    format: logFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    tailable: true
  }),

  // Arquivo para logs de acesso/requisições
  new winston.transports.File({
    filename: path.join(logDir, 'access.log'),
    level: 'http',
    format: logFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 3,
    tailable: true
  })
];

// Adicionar console apenas em desenvolvimento
if (process.env.NODE_ENV !== 'production') {
  transports.push(
    new winston.transports.Console({
      level: 'debug',
      format: consoleFormat
    })
  );
}

// Criar logger principal
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  transports,
  exitOnError: false
});

// Logger específico para requisições HTTP
const accessLogger = winston.createLogger({
  level: 'http',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(logDir, 'access.log'),
      maxsize: 5242880,
      maxFiles: 3
    })
  ]
});

// Logger para auditoria (ações importantes)
const auditLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(logDir, 'audit.log'),
      maxsize: 5242880,
      maxFiles: 10
    })
  ]
});

// Middleware para logging de requisições
const requestLogger = (req, res, next) => {
  const start = Date.now();
  
  // Capturar dados da requisição
  const requestData = {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    userId: req.user?.id || null,
    timestamp: new Date().toISOString()
  };

  // Log da requisição
  accessLogger.http('Request received', requestData);

  // Interceptar resposta
  const originalSend = res.send;
  res.send = function(data) {
    const duration = Date.now() - start;
    
    const responseData = {
      ...requestData,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: res.get('Content-Length') || 0
    };

    // Log da resposta
    if (res.statusCode >= 400) {
      accessLogger.warn('Request completed with error', responseData);
    } else {
      accessLogger.http('Request completed', responseData);
    }

    originalSend.call(this, data);
  };

  next();
};

// Função para log de auditoria
const logAudit = (action, userId, details = {}) => {
  auditLogger.info('Audit log', {
    action,
    userId,
    timestamp: new Date().toISOString(),
    ...details
  });
};

// Função para log de erro com contexto
const logError = (error, context = {}) => {
  logger.error('Application error', {
    message: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString(),
    ...context
  });
};

// Função para log de performance
const logPerformance = (operation, duration, details = {}) => {
  logger.info('Performance log', {
    operation,
    duration: `${duration}ms`,
    timestamp: new Date().toISOString(),
    ...details
  });
};

// Função para log de segurança
const logSecurity = (event, details = {}) => {
  logger.warn('Security event', {
    event,
    timestamp: new Date().toISOString(),
    ...details
  });
};

// Função para log de WhatsApp
const logWhatsApp = (event, phoneNumber, details = {}) => {
  logger.info('WhatsApp event', {
    event,
    phoneNumber,
    timestamp: new Date().toISOString(),
    ...details
  });
};

// Função para log de banco de dados
const logDatabase = (operation, collection, details = {}) => {
  logger.debug('Database operation', {
    operation,
    collection,
    timestamp: new Date().toISOString(),
    ...details
  });
};

// Stream para integração com Morgan (HTTP logging)
logger.stream = {
  write: (message) => {
    accessLogger.http(message.trim());
  }
};

module.exports = {
  logger,
  accessLogger,
  auditLogger,
  requestLogger,
  logAudit,
  logError,
  logPerformance,
  logSecurity,
  logWhatsApp,
  logDatabase
};