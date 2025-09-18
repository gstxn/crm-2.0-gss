const NodeCache = require('node-cache');

// Cache com TTL de 5 minutos para dados do dashboard
const dashboardCache = new NodeCache({ stdTTL: 300 });

// Cache com TTL de 10 minutos para listas de dados
const dataCache = new NodeCache({ stdTTL: 600 });

// Cache com TTL de 30 minutos para dados estáticos
const staticCache = new NodeCache({ stdTTL: 1800 });

class CacheService {
  // Dashboard cache methods
  static getDashboardStats() {
    return dashboardCache.get('dashboard_stats');
  }

  static setDashboardStats(data) {
    return dashboardCache.set('dashboard_stats', data);
  }

  static getRecentActivities() {
    return dashboardCache.get('recent_activities');
  }

  static setRecentActivities(data) {
    return dashboardCache.set('recent_activities', data);
  }

  static getPendingTasks() {
    return dashboardCache.get('pending_tasks');
  }

  static setPendingTasks(data) {
    return dashboardCache.set('pending_tasks', data);
  }

  // Data cache methods
  static getMedicos(key) {
    return dataCache.get(`medicos_${key}`);
  }

  static setMedicos(key, data) {
    return dataCache.set(`medicos_${key}`, data);
  }

  static getClientes(key) {
    return dataCache.get(`clientes_${key}`);
  }

  static setClientes(key, data) {
    return dataCache.set(`clientes_${key}`, data);
  }

  static getOportunidades(key) {
    return dataCache.get(`oportunidades_${key}`);
  }

  static setOportunidades(key, data) {
    return dataCache.set(`oportunidades_${key}`, data);
  }

  // Static data cache methods
  static getEspecialidades() {
    return staticCache.get('especialidades');
  }

  static setEspecialidades(data) {
    return staticCache.set('especialidades', data);
  }

  static getCidades() {
    return staticCache.get('cidades');
  }

  static setCidades(data) {
    return staticCache.set('cidades', data);
  }

  // Utility methods
  static clearDashboardCache() {
    dashboardCache.flushAll();
  }

  static clearDataCache() {
    dataCache.flushAll();
  }

  static clearStaticCache() {
    staticCache.flushAll();
  }

  static clearAllCache() {
    dashboardCache.flushAll();
    dataCache.flushAll();
    staticCache.flushAll();
  }

  // Generate cache key for complex queries
  static generateKey(prefix, params) {
    const sortedParams = Object.keys(params)
      .sort()
      .reduce((result, key) => {
        result[key] = params[key];
        return result;
      }, {});
    
    return `${prefix}_${Buffer.from(JSON.stringify(sortedParams)).toString('base64')}`;
  }

  // Cache statistics
  static getStats() {
    return {
      dashboard: dashboardCache.getStats(),
      data: dataCache.getStats(),
      static: staticCache.getStats()
    };
  }
}

module.exports = CacheService;