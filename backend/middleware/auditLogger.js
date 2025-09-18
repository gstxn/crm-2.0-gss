const { logAudit, logSecurity, logDatabase } = require('../utils/logger');

/**
 * Middleware para log de auditoria de ações importantes
 */
const auditMiddleware = (action, options = {}) => {
  return (req, res, next) => {
    // Capturar dados originais antes da modificação
    const originalSend = res.send;
    const startTime = Date.now();

    res.send = function(data) {
      const duration = Date.now() - startTime;
      
      // Log apenas se a operação foi bem-sucedida
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const auditData = {
          action,
          userId: req.user?.id || 'anonymous',
          userEmail: req.user?.email,
          ip: req.ip || req.connection.remoteAddress,
          userAgent: req.get('User-Agent'),
          method: req.method,
          url: req.originalUrl,
          statusCode: res.statusCode,
          duration: `${duration}ms`,
          timestamp: new Date().toISOString(),
          ...options.extraData
        };

        // Adicionar dados específicos baseados no tipo de ação
        if (req.params) {
          auditData.resourceId = req.params.id;
        }

        if (req.body && options.logBody) {
          // Filtrar dados sensíveis
          const sanitizedBody = { ...req.body };
          delete sanitizedBody.password;
          delete sanitizedBody.token;
          delete sanitizedBody.secret;
          auditData.requestData = sanitizedBody;
        }

        if (options.logResponse && data) {
          try {
            const responseData = JSON.parse(data);
            auditData.responseData = responseData;
          } catch (e) {
            // Ignorar se não for JSON válido
          }
        }

        logAudit(action, req.user?.id || 'anonymous', auditData);
      }

      originalSend.call(this, data);
    };

    next();
  };
};

/**
 * Middleware específico para operações de autenticação
 */
const authAuditMiddleware = (action) => {
  return (req, res, next) => {
    const originalSend = res.send;

  res.send = function(data) {
    const securityData = {
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('User-Agent'),
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      timestamp: new Date().toISOString()
    };

    if (req.body?.email) {
      securityData.email = req.body.email;
    }

    // Log baseado no resultado
    if (res.statusCode === 200 || res.statusCode === 201) {
      if (req.originalUrl.includes('login')) {
        logSecurity('Successful login attempt', securityData);
      } else if (req.originalUrl.includes('register')) {
        logSecurity('New user registration', securityData);
      }
    } else if (res.statusCode === 401 || res.statusCode === 403) {
      if (req.originalUrl.includes('login')) {
        logSecurity('Failed login attempt', securityData);
      } else {
        logSecurity('Unauthorized access attempt', securityData);
      }
    }

    originalSend.call(this, data);
  };

  next();
  };
};

/**
 * Middleware para log de operações de banco de dados
 */
const dbAuditMiddleware = (operation, collection) => {
  return (req, res, next) => {
    const originalSend = res.send;
    const startTime = Date.now();

    res.send = function(data) {
      const duration = Date.now() - startTime;
      
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const dbData = {
          userId: req.user?.id,
          resourceId: req.params?.id,
          method: req.method,
          url: req.originalUrl,
          duration: `${duration}ms`,
          statusCode: res.statusCode
        };

        logDatabase(operation, collection, dbData);
      }

      originalSend.call(this, data);
    };

    next();
  };
};

/**
 * Middleware para log de uploads de arquivos
 */
const fileUploadAuditMiddleware = (req, res, next) => {
  const originalSend = res.send;

  res.send = function(data) {
    if (res.statusCode >= 200 && res.statusCode < 300 && req.file) {
      const fileData = {
        fileName: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype,
        destination: req.file.destination,
        userId: req.user?.id,
        ip: req.ip
      };

      logAudit('File upload', req.user?.id || 'anonymous', fileData);
    }

    originalSend.call(this, data);
  };

  next();
};

/**
 * Middleware para log de operações críticas do sistema
 */
const criticalOperationAuditMiddleware = (operationType) => {
  return (req, res, next) => {
    const originalSend = res.send;
    const startTime = Date.now();

    res.send = function(data) {
      const duration = Date.now() - startTime;
      
      const criticalData = {
        operationType,
        userId: req.user?.id,
        userRole: req.user?.role,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };

      // Adicionar dados específicos da operação
      if (req.body) {
        const sanitizedBody = { ...req.body };
        delete sanitizedBody.password;
        delete sanitizedBody.token;
        criticalData.operationData = sanitizedBody;
      }

      if (res.statusCode >= 200 && res.statusCode < 300) {
        logAudit(`Critical operation: ${operationType}`, req.user?.id || 'system', criticalData);
      } else {
        logSecurity(`Failed critical operation: ${operationType}`, criticalData);
      }

      originalSend.call(this, data);
    };

    next();
  };
};

/**
 * Funções auxiliares para logs específicos
 */
const logUserAction = (action, userId, details = {}) => {
  logAudit(action, userId, {
    timestamp: new Date().toISOString(),
    ...details
  });
};

const logSystemEvent = (event, details = {}) => {
  logAudit(`System event: ${event}`, 'system', {
    timestamp: new Date().toISOString(),
    ...details
  });
};

const logDataExport = (userId, exportType, recordCount, details = {}) => {
  logAudit('Data export', userId, {
    exportType,
    recordCount,
    timestamp: new Date().toISOString(),
    ...details
  });
};

const logDataImport = (userId, importType, recordCount, details = {}) => {
  logAudit('Data import', userId, {
    importType,
    recordCount,
    timestamp: new Date().toISOString(),
    ...details
  });
};

module.exports = {
  auditMiddleware,
  authAuditMiddleware,
  dbAuditMiddleware,
  fileUploadAuditMiddleware,
  criticalOperationAuditMiddleware,
  logUserAction,
  logSystemEvent,
  logDataExport,
  logDataImport
};