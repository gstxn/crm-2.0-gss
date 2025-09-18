/**
 * Middleware centralizado para tratamento de erros
 */

const { logger, logError, logSecurity } = require('../utils/logger');

// Classe personalizada para erros da aplicação
class AppError extends Error {
  constructor(message, statusCode, errorCode = null) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Códigos de erro padronizados
const ERROR_CODES = {
  // Autenticação e autorização
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  
  // Validação
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  REQUIRED_FIELD: 'REQUIRED_FIELD',
  INVALID_FORMAT: 'INVALID_FORMAT',
  
  // Recursos
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  
  // Banco de dados
  DATABASE_ERROR: 'DATABASE_ERROR',
  DUPLICATE_KEY: 'DUPLICATE_KEY',
  CAST_ERROR: 'CAST_ERROR',
  
  // Rate limiting
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  
  // Upload de arquivos
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  INVALID_FILE_TYPE: 'INVALID_FILE_TYPE',
  
  // Integração externa
  EXTERNAL_API_ERROR: 'EXTERNAL_API_ERROR',
  WHATSAPP_ERROR: 'WHATSAPP_ERROR',
  GOOGLE_SHEETS_ERROR: 'GOOGLE_SHEETS_ERROR',
  
  // Sistema
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE'
};

// Tratamento de erros do Mongoose
const handleCastErrorDB = err => {
  const message = `Recurso inválido: ${err.path} = ${err.value}`;
  return new AppError(message, 400, ERROR_CODES.CAST_ERROR);
};

const handleDuplicateFieldsDB = err => {
  const value = err.errmsg.match(/(["])(\\?.)*?\1/)[0];
  const message = `Valor duplicado: ${value}. Use outro valor!`;
  return new AppError(message, 400, ERROR_CODES.DUPLICATE_KEY);
};

const handleValidationErrorDB = err => {
  const errors = Object.values(err.errors).map(el => el.message);
  const message = `Dados inválidos: ${errors.join('. ')}`;
  return new AppError(message, 400, ERROR_CODES.VALIDATION_ERROR);
};

const handleJWTError = () =>
  new AppError('Token inválido. Faça login novamente!', 401, ERROR_CODES.TOKEN_INVALID);

const handleJWTExpiredError = () =>
  new AppError('Seu token expirou! Faça login novamente.', 401, ERROR_CODES.TOKEN_EXPIRED);

// Enviar erro para desenvolvimento
const sendErrorDev = (err, res) => {
  logError(err, {
    statusCode: err.statusCode,
    errorCode: err.errorCode,
    url: res.req?.originalUrl,
    method: res.req?.method,
    userId: res.req?.user?.id
  });
  
  res.status(err.statusCode).json({
    success: false,
    error: {
      status: err.status,
      message: err.message,
      code: err.errorCode,
      stack: err.stack
    }
  });
};

// Enviar erro para produção
const sendErrorProd = (err, res) => {
  // Log do erro com contexto
  const errorContext = {
    statusCode: err.statusCode,
    errorCode: err.errorCode,
    url: res.req?.originalUrl,
    method: res.req?.method,
    userId: res.req?.user?.id,
    userAgent: res.req?.get('User-Agent'),
    ip: res.req?.ip
  };

  // Erro operacional, confiável: enviar mensagem para cliente
  if (err.isOperational) {
    logger.warn('Operational error occurred', errorContext);
    
    res.status(err.statusCode).json({
      success: false,
      error: {
        message: err.message,
        code: err.errorCode
      }
    });
  } else {
    // Erro de programação: não vazar detalhes para cliente
    logError(err, errorContext);
    
    res.status(500).json({
      success: false,
      error: {
        message: 'Algo deu errado!',
        code: ERROR_CODES.INTERNAL_ERROR
      }
    });
  }
};

// Middleware principal de tratamento de erros
const globalErrorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // Log de eventos de segurança
  if (err.statusCode === 401 || err.statusCode === 403) {
    logSecurity('Authentication/Authorization failure', {
      url: req.originalUrl,
      method: req.method,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user?.id
    });
  }

  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(err, res);
  } else {
    let error = { ...err };
    error.message = err.message;

    // Tratar diferentes tipos de erro
    if (error.name === 'CastError') error = handleCastErrorDB(error);
    if (error.code === 11000) error = handleDuplicateFieldsDB(error);
    if (error.name === 'ValidationError') error = handleValidationErrorDB(error);
    if (error.name === 'JsonWebTokenError') error = handleJWTError();
    if (error.name === 'TokenExpiredError') error = handleJWTExpiredError();

    sendErrorProd(error, res);
  }
};

// Wrapper para funções assíncronas
const catchAsync = fn => {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
};

// Middleware para capturar rotas não encontradas
const notFound = (req, res, next) => {
  logger.warn('Route not found', {
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  
  const message = `Rota não encontrada: ${req.originalUrl}`;
  next(new AppError(message, 404, ERROR_CODES.NOT_FOUND));
};

module.exports = {
  AppError,
  ERROR_CODES,
  globalErrorHandler,
  catchAsync,
  notFound
};