const rateLimit = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const Redis = require('ioredis');

// Configuração do Redis com tratamento de erro
let redis = null;
let redisAvailable = false;

try {
  redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD,
    retryDelayOnFailover: 100,
    maxRetriesPerRequest: 1,
    lazyConnect: true
  });
  
  redis.on('connect', () => {
    redisAvailable = true;
    console.log('Redis conectado para rate limiting');
  });
  
  redis.on('error', (err) => {
    redisAvailable = false;
    console.log('Redis indisponível para rate limiting - usando memória local:', err.message);
  });
} catch (error) {
  console.log('Erro ao inicializar Redis para rate limiting:', error.message);
  redisAvailable = false;
}

// Função para criar store baseado na disponibilidade do Redis
function createStore() {
  if (redisAvailable && redis) {
    try {
      return new RedisStore({
        sendCommand: (...args) => redis.call(...args),
      });
    } catch (error) {
      console.log('Erro ao criar RedisStore, usando memória local:', error.message);
      return undefined; // Usar store padrão em memória
    }
  }
  return undefined; // Usar store padrão em memória
}

// Rate limiter para API geral
const apiLimiter = rateLimit({
  store: createStore(),
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // máximo 100 requests por IP por janela
  message: {
    success: false,
    message: 'Muitas requisições. Tente novamente em 15 minutos.',
    error: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter específico para WhatsApp
const whatsappLimiter = rateLimit({
  store: createStore(),
  windowMs: 60 * 1000, // 1 minuto
  max: 20, // máximo 20 mensagens por minuto por IP
  message: {
    success: false,
    message: 'Limite de mensagens WhatsApp excedido. Aguarde 1 minuto.',
    error: 'WHATSAPP_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter para disparos em massa
const bulkDispatchLimiter = rateLimit({
  store: createStore(),
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 5, // máximo 5 disparos em massa por hora por IP
  message: {
    success: false,
    message: 'Limite de disparos em massa excedido. Aguarde 1 hora.',
    error: 'BULK_DISPATCH_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter para login
const loginLimiter = rateLimit({
  store: createStore(),
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // máximo 5 tentativas de login por IP
  message: {
    success: false,
    message: 'Muitas tentativas de login. Tente novamente em 15 minutos.',
    error: 'LOGIN_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // não contar requests bem-sucedidos
});

// Classe para controle de rate limiting avançado
class AdvancedRateLimiter {
  constructor() {
    this.redis = redis;
    this.redisAvailable = redisAvailable;
    this.memoryStore = new Map(); // Fallback para quando Redis não está disponível
    this.limits = {
      // Limites por usuário para WhatsApp
      whatsapp: {
        perMinute: 20,
        perHour: 300,
        perDay: 1000
      },
      // Limites para disparos em massa
      bulk: {
        perHour: 5,
        perDay: 20,
        maxContactsPerDispatch: 1000
      },
      // Limites por número de telefone
      phoneNumber: {
        perHour: 10,
        perDay: 50
      }
    };
  }

  // Verificar limite para usuário específico
  async checkUserLimit(userId, action, timeWindow = 'minute') {
    const key = `rate_limit:user:${userId}:${action}:${timeWindow}`;
    const limit = this.limits[action]?.[`per${timeWindow.charAt(0).toUpperCase() + timeWindow.slice(1)}`];
    
    if (!limit) {
      return { allowed: true, remaining: Infinity };
    }

    const windowMs = this.getWindowMs(timeWindow);
    
    if (!this.redisAvailable || !this.redis) {
      // Fallback para memória local
      return this.checkMemoryLimit(key, limit, windowMs);
    }
    
    try {
      const current = await this.redis.get(key);
      const count = parseInt(current) || 0;

      if (count >= limit) {
        const ttl = await this.redis.ttl(key);
        return {
          allowed: false,
          remaining: 0,
          resetTime: Date.now() + (ttl * 1000),
          limit
        };
      }

      // Incrementar contador
      const pipeline = this.redis.pipeline();
      pipeline.incr(key);
      pipeline.expire(key, Math.ceil(windowMs / 1000));
      await pipeline.exec();

      return {
        allowed: true,
        remaining: limit - count - 1,
        limit
      };
    } catch (error) {
      console.log('Erro no Redis, usando fallback de memória:', error.message);
      return this.checkMemoryLimit(key, limit, windowMs);
    }
  }

  // Verificar limite para número de telefone
  async checkPhoneLimit(phoneNumber, timeWindow = 'hour') {
    const normalizedPhone = phoneNumber.replace(/\D/g, '');
    const key = `rate_limit:phone:${normalizedPhone}:${timeWindow}`;
    const limit = this.limits.phoneNumber[`per${timeWindow.charAt(0).toUpperCase() + timeWindow.slice(1)}`];
    
    const windowMs = this.getWindowMs(timeWindow);
    
    if (!this.redisAvailable || !this.redis) {
      // Fallback para memória local
      return this.checkMemoryLimit(key, limit, windowMs);
    }
    
    try {
      const current = await this.redis.get(key);
      const count = parseInt(current) || 0;

      if (count >= limit) {
        const ttl = await this.redis.ttl(key);
        return {
          allowed: false,
          remaining: 0,
          resetTime: Date.now() + (ttl * 1000),
          limit
        };
      }

      // Incrementar contador
      const pipeline = this.redis.pipeline();
      pipeline.incr(key);
      pipeline.expire(key, Math.ceil(windowMs / 1000));
      await pipeline.exec();

      return {
        allowed: true,
        remaining: limit - count - 1,
        limit
      };
    } catch (error) {
      console.log('Erro no Redis para phone limit, usando fallback de memória:', error.message);
      return this.checkMemoryLimit(key, limit, windowMs);
    }
  }
  
  // Método de fallback usando memória local
  checkMemoryLimit(key, limit, windowMs) {
    const now = Date.now();
    const entry = this.memoryStore.get(key);
    
    if (!entry || now > entry.resetTime) {
      // Criar nova entrada ou resetar expirada
      this.memoryStore.set(key, {
        count: 1,
        resetTime: now + windowMs
      });
      
      return {
        allowed: true,
        remaining: limit - 1,
        limit,
        mode: 'memory'
      };
    }
    
    if (entry.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: entry.resetTime,
        limit,
        mode: 'memory'
      };
    }
    
    // Incrementar contador
    entry.count++;
    
    return {
      allowed: true,
      remaining: limit - entry.count,
      limit,
      mode: 'memory'
    };
  }

  // Verificar se pode iniciar disparo em massa
  async checkBulkDispatchLimit(userId, contactCount) {
    // Verificar limite de disparos por hora
    const hourlyCheck = await this.checkUserLimit(userId, 'bulk', 'hour');
    if (!hourlyCheck.allowed) {
      return {
        allowed: false,
        reason: 'Limite de disparos por hora excedido',
        resetTime: hourlyCheck.resetTime
      };
    }

    // Verificar limite de disparos por dia
    const dailyCheck = await this.checkUserLimit(userId, 'bulk', 'day');
    if (!dailyCheck.allowed) {
      return {
        allowed: false,
        reason: 'Limite de disparos por dia excedido',
        resetTime: dailyCheck.resetTime
      };
    }

    // Verificar limite de contatos por disparo
    if (contactCount > this.limits.bulk.maxContactsPerDispatch) {
      return {
        allowed: false,
        reason: `Máximo ${this.limits.bulk.maxContactsPerDispatch} contatos por disparo`,
        maxContacts: this.limits.bulk.maxContactsPerDispatch
      };
    }

    return { allowed: true };
  }

  // Obter tempo da janela em milissegundos
  getWindowMs(timeWindow) {
    const windows = {
      minute: 60 * 1000,
      hour: 60 * 60 * 1000,
      day: 24 * 60 * 60 * 1000
    };
    return windows[timeWindow] || windows.minute;
  }

  // Middleware para verificar limite de usuário
  userLimitMiddleware(action, timeWindow = 'minute') {
    return async (req, res, next) => {
      try {
        const userId = req.user?.id || req.user?._id;
        if (!userId) {
          return res.status(401).json({
            success: false,
            message: 'Usuário não autenticado'
          });
        }

        const result = await this.checkUserLimit(userId, action, timeWindow);
        
        if (!result.allowed) {
          return res.status(429).json({
            success: false,
            message: `Limite de ${action} excedido`,
            error: 'USER_RATE_LIMIT_EXCEEDED',
            resetTime: result.resetTime,
            limit: result.limit
          });
        }

        // Adicionar informações de rate limit nos headers
        res.set({
          'X-RateLimit-Limit': result.limit,
          'X-RateLimit-Remaining': result.remaining
        });

        next();
      } catch (error) {
        console.error('Erro no rate limiter:', error);
        next(); // Continuar em caso de erro para não bloquear o sistema
      }
    };
  }

  // Middleware para verificar limite de telefone
  phoneLimitMiddleware(timeWindow = 'hour') {
    return async (req, res, next) => {
      try {
        const phoneNumber = req.body.phone || req.params.phone || req.query.phone;
        if (!phoneNumber) {
          return next();
        }

        const result = await this.checkPhoneLimit(phoneNumber, timeWindow);
        
        if (!result.allowed) {
          return res.status(429).json({
            success: false,
            message: 'Limite de mensagens para este número excedido',
            error: 'PHONE_RATE_LIMIT_EXCEEDED',
            resetTime: result.resetTime,
            limit: result.limit
          });
        }

        next();
      } catch (error) {
        console.error('Erro no rate limiter de telefone:', error);
        next();
      }
    };
  }

  // Middleware para verificar limite de disparo em massa
  bulkDispatchLimitMiddleware() {
    return async (req, res, next) => {
      try {
        const userId = req.user?.id || req.user?._id;
        const contactCount = req.body.contactCount || req.body.filters?.estimatedCount || 0;

        if (!userId) {
          return res.status(401).json({
            success: false,
            message: 'Usuário não autenticado'
          });
        }

        const result = await this.checkBulkDispatchLimit(userId, contactCount);
        
        if (!result.allowed) {
          return res.status(429).json({
            success: false,
            message: result.reason,
            error: 'BULK_DISPATCH_RATE_LIMIT_EXCEEDED',
            resetTime: result.resetTime,
            maxContacts: result.maxContacts
          });
        }

        next();
      } catch (error) {
        console.error('Erro no rate limiter de disparo em massa:', error);
        next();
      }
    };
  }

  // Resetar limites para usuário (admin)
  async resetUserLimits(userId, action = null) {
    const pattern = action 
      ? `rate_limit:user:${userId}:${action}:*`
      : `rate_limit:user:${userId}:*`;
    
    const keys = await this.redis.keys(pattern);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
    
    return { success: true, deletedKeys: keys.length };
  }

  // Obter estatísticas de uso
  async getUserStats(userId) {
    const stats = {};
    const actions = ['whatsapp', 'bulk'];
    const timeWindows = ['minute', 'hour', 'day'];

    for (const action of actions) {
      stats[action] = {};
      for (const window of timeWindows) {
        const key = `rate_limit:user:${userId}:${action}:${window}`;
        const count = await this.redis.get(key);
        const ttl = await this.redis.ttl(key);
        
        stats[action][window] = {
          used: parseInt(count) || 0,
          limit: this.limits[action]?.[`per${window.charAt(0).toUpperCase() + window.slice(1)}`] || 0,
          resetIn: ttl > 0 ? ttl : 0
        };
      }
    }

    return stats;
  }
}

// Instância global do rate limiter avançado
const advancedRateLimiter = new AdvancedRateLimiter();

module.exports = {
  apiLimiter,
  whatsappLimiter,
  bulkDispatchLimiter,
  loginLimiter,
  advancedRateLimiter,
  redis
};