const redis = require('redis');
const { logger } = require('../utils/logger');

// Configuração do cliente Redis
let redisClient = null;
let isRedisConnected = false;

// Inicializar conexão Redis
const initRedis = async () => {
  // Verificar se Redis está desabilitado
  if (process.env.REDIS_ENABLED === 'false') {
    logger.info('Redis desabilitado - Cache em memória será usado');
    isRedisConnected = false;
    return null;
  }

  try {
    redisClient = redis.createClient({
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      db: process.env.REDIS_DB || 0,
      retry_strategy: (options) => {
        if (options.error && options.error.code === 'ECONNREFUSED') {
          logger.error('Redis server recusou conexão');
          return new Error('Redis server recusou conexão');
        }
        if (options.total_retry_time > 1000 * 60 * 60) {
          logger.error('Tempo limite de retry do Redis excedido');
          return new Error('Tempo limite de retry excedido');
        }
        if (options.attempt > 10) {
          return undefined;
        }
        // Reconectar após
        return Math.min(options.attempt * 100, 3000);
      }
    });

    redisClient.on('connect', () => {
      logger.info('Redis conectado com sucesso');
      isRedisConnected = true;
    });

    redisClient.on('error', (err) => {
      logger.error('Erro no Redis:', err);
      isRedisConnected = false;
    });

    redisClient.on('end', () => {
      logger.warn('Conexão Redis encerrada');
      isRedisConnected = false;
    });

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    logger.error('Erro ao inicializar Redis:', error);
    isRedisConnected = false;
    return null;
  }
};

// Middleware de cache genérico
const cacheMiddleware = (duration = 300) => {
  return async (req, res, next) => {
    // Se Redis não estiver disponível, pular cache
    if (!isRedisConnected || !redisClient) {
      return next();
    }

    try {
      // Gerar chave única baseada na rota e parâmetros
      const cacheKey = generateCacheKey(req);
      
      // Tentar buscar dados do cache
      const cachedData = await redisClient.get(cacheKey);
      
      if (cachedData) {
        logger.debug(`Cache hit para: ${cacheKey}`);
        const parsedData = JSON.parse(cachedData);
        return res.json({
          ...parsedData,
          fromCache: true,
          cacheTimestamp: new Date().toISOString()
        });
      }

      // Se não houver cache, interceptar a resposta
      const originalJson = res.json;
      res.json = function(data) {
        // Salvar no cache apenas se a resposta for bem-sucedida
        if (res.statusCode === 200 && data) {
          redisClient.setEx(cacheKey, duration, JSON.stringify(data))
            .catch(err => logger.error('Erro ao salvar no cache:', err));
          logger.debug(`Cache set para: ${cacheKey}`);
        }
        
        // Chamar o método original
        return originalJson.call(this, data);
      };

      next();
    } catch (error) {
      logger.error('Erro no middleware de cache:', error);
      next();
    }
  };
};

// Gerar chave de cache única
const generateCacheKey = (req) => {
  const { method, originalUrl, user } = req;
  const userId = user ? user.id : 'anonymous';
  const queryString = JSON.stringify(req.query);
  const bodyString = method === 'POST' ? JSON.stringify(req.body) : '';
  
  return `cache:${method}:${originalUrl}:${userId}:${Buffer.from(queryString + bodyString).toString('base64')}`;
};

// Cache específico para dashboard
const dashboardCache = cacheMiddleware(180); // 3 minutos

// Cache para listas (médicos, clientes, etc.)
const listCache = cacheMiddleware(600); // 10 minutos

// Cache para dados estáticos
const staticCache = cacheMiddleware(3600); // 1 hora

// Cache para relatórios
const reportCache = cacheMiddleware(900); // 15 minutos

// Função para invalidar cache específico
const invalidateCache = async (pattern) => {
  if (!isRedisConnected || !redisClient) {
    return;
  }

  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
      logger.info(`Cache invalidado: ${keys.length} chaves removidas para padrão ${pattern}`);
    }
  } catch (error) {
    logger.error('Erro ao invalidar cache:', error);
  }
};

// Invalidar cache por entidade
const invalidateEntityCache = async (entity, id = '*') => {
  const patterns = [
    `cache:GET:*/${entity}*`,
    `cache:GET:*/dashboard*`,
    `cache:GET:*/relatorio*`
  ];

  for (const pattern of patterns) {
    await invalidateCache(pattern);
  }
};

// Middleware para invalidar cache após operações de escrita
const invalidateCacheAfterWrite = (entity) => {
  return async (req, res, next) => {
    const originalJson = res.json;
    res.json = function(data) {
      // Se a operação foi bem-sucedida, invalidar cache relacionado
      if (res.statusCode >= 200 && res.statusCode < 300) {
        invalidateEntityCache(entity)
          .catch(err => logger.error('Erro ao invalidar cache:', err));
      }
      
      return originalJson.call(this, data);
    };
    
    next();
  };
};

// Cache para queries específicas do MongoDB
const queryCache = {
  // Cache para contagem de documentos
  count: async (model, query = {}, duration = 300) => {
    if (!isRedisConnected) {
      return await model.countDocuments(query);
    }

    const cacheKey = `count:${model.modelName}:${JSON.stringify(query)}`;
    
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached !== null) {
        return parseInt(cached);
      }

      const count = await model.countDocuments(query);
      await redisClient.setEx(cacheKey, duration, count.toString());
      return count;
    } catch (error) {
      logger.error('Erro no cache de contagem:', error);
      return await model.countDocuments(query);
    }
  },

  // Cache para agregações
  aggregate: async (model, pipeline, duration = 600) => {
    if (!isRedisConnected) {
      return await model.aggregate(pipeline);
    }

    const cacheKey = `aggregate:${model.modelName}:${JSON.stringify(pipeline)}`;
    
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const result = await model.aggregate(pipeline);
      await redisClient.setEx(cacheKey, duration, JSON.stringify(result));
      return result;
    } catch (error) {
      logger.error('Erro no cache de agregação:', error);
      return await model.aggregate(pipeline);
    }
  },

  // Cache para finds simples
  find: async (model, query = {}, options = {}, duration = 300) => {
    if (!isRedisConnected) {
      return await model.find(query, null, options);
    }

    const cacheKey = `find:${model.modelName}:${JSON.stringify({ query, options })}`;
    
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const result = await model.find(query, null, options);
      await redisClient.setEx(cacheKey, duration, JSON.stringify(result));
      return result;
    } catch (error) {
      logger.error('Erro no cache de find:', error);
      return await model.find(query, null, options);
    }
  }
};

// Função para limpar todo o cache
const clearAllCache = async () => {
  if (!isRedisConnected || !redisClient) {
    return;
  }

  try {
    await redisClient.flushdb();
    logger.info('Todo o cache foi limpo');
  } catch (error) {
    logger.error('Erro ao limpar cache:', error);
  }
};

// Função para obter estatísticas do cache
const getCacheStats = async () => {
  if (!isRedisConnected || !redisClient) {
    return { connected: false };
  }

  try {
    const info = await redisClient.info('memory');
    const keyspace = await redisClient.info('keyspace');
    
    return {
      connected: true,
      memory: info,
      keyspace: keyspace,
      totalKeys: await redisClient.dbsize()
    };
  } catch (error) {
    logger.error('Erro ao obter estatísticas do cache:', error);
    return { connected: false, error: error.message };
  }
};

// Middleware para adicionar headers de cache
const cacheHeaders = (maxAge = 300) => {
  return (req, res, next) => {
    res.set({
      'Cache-Control': `public, max-age=${maxAge}`,
      'ETag': `"${Date.now()}"`,
      'Last-Modified': new Date().toUTCString()
    });
    next();
  };
};

module.exports = {
  initRedis,
  cacheMiddleware,
  dashboardCache,
  listCache,
  staticCache,
  reportCache,
  invalidateCache,
  invalidateEntityCache,
  invalidateCacheAfterWrite,
  queryCache,
  clearAllCache,
  getCacheStats,
  cacheHeaders,
  isRedisConnected: () => isRedisConnected,
  redisClient: () => redisClient
};