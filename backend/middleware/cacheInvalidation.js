const CacheService = require('../services/cacheService');

/**
 * Middleware para invalidar cache quando dados são modificados
 */
class CacheInvalidationMiddleware {
  // Invalidar cache do dashboard após modificações
  static invalidateDashboard(req, res, next) {
    // Armazenar a função original de res.json
    const originalJson = res.json;
    
    // Sobrescrever res.json para invalidar cache após resposta bem-sucedida
    res.json = function(data) {
      // Se a resposta foi bem-sucedida (status 2xx), invalidar cache
      if (res.statusCode >= 200 && res.statusCode < 300) {
        CacheService.clearDashboardCache();
      }
      
      // Chamar a função original
      return originalJson.call(this, data);
    };
    
    next();
  }

  // Invalidar cache de médicos após modificações
  static invalidateMedicos(req, res, next) {
    const originalJson = res.json;
    
    res.json = function(data) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        CacheService.clearDataCache(); // Limpar cache de dados
        CacheService.clearDashboardCache(); // Também limpar dashboard
      }
      
      return originalJson.call(this, data);
    };
    
    next();
  }

  // Invalidar cache de clientes após modificações
  static invalidateClientes(req, res, next) {
    const originalJson = res.json;
    
    res.json = function(data) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        CacheService.clearDataCache();
        CacheService.clearDashboardCache();
      }
      
      return originalJson.call(this, data);
    };
    
    next();
  }

  // Invalidar cache de oportunidades após modificações
  static invalidateOportunidades(req, res, next) {
    const originalJson = res.json;
    
    res.json = function(data) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        CacheService.clearDataCache();
        CacheService.clearDashboardCache();
      }
      
      return originalJson.call(this, data);
    };
    
    next();
  }

  // Invalidar todo o cache (para operações críticas)
  static invalidateAll(req, res, next) {
    const originalJson = res.json;
    
    res.json = function(data) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        CacheService.clearAllCache();
      }
      
      return originalJson.call(this, data);
    };
    
    next();
  }

  // Middleware para operações de leitura que não precisam invalidar cache
  static noInvalidation(req, res, next) {
    next();
  }

  // Invalidar cache específico por ID
  static invalidateById(entity) {
    return (req, res, next) => {
      const originalJson = res.json;
      
      res.json = function(data) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          // Invalidar cache específico do item
          const cacheKey = `${entity}_${req.params.id}`;
          CacheService.clearDataCache(); // Por simplicidade, limpar todo o cache de dados
          CacheService.clearDashboardCache();
        }
        
        return originalJson.call(this, data);
      };
      
      next();
    };
  }
}

module.exports = CacheInvalidationMiddleware;