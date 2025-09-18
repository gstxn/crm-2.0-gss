const { logger, logError } = require('./logger');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Sistema de Monitoramento e Alertas
 */
class MonitoringService {
  constructor() {
    this.metrics = {
      requests: {
        total: 0,
        errors: 0,
        lastMinute: [],
        responseTime: []
      },
      system: {
        memory: [],
        cpu: [],
        disk: []
      },
      database: {
        connections: 0,
        queries: 0,
        errors: 0,
        slowQueries: []
      },
      whatsapp: {
        messages: 0,
        errors: 0,
        connections: 0
      },
      alerts: {
        sent: 0,
        lastAlert: null
      }
    };

    this.thresholds = {
      responseTime: 5000, // 5 segundos
      errorRate: 0.05, // 5%
      memoryUsage: 0.85, // 85%
      cpuUsage: 0.80, // 80%
      diskUsage: 0.90, // 90%
      dbConnections: 100,
      requestsPerMinute: 1000
    };

    this.alertCooldown = 5 * 60 * 1000; // 5 minutos
    this.emailTransporter = null;
    this.initializeEmailTransporter();
    
    // Iniciar coleta de métricas
    this.startMetricsCollection();
  }

  /**
   * Inicializar transportador de email
   */
  initializeEmailTransporter() {
    if (process.env.EMAIL_HOST && process.env.EMAIL_USER) {
      this.emailTransporter = nodemailer.createTransporter({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT || 587,
        secure: false,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });
    }
  }

  /**
   * Registrar métrica de requisição
   */
  recordRequest(responseTime, statusCode) {
    const now = Date.now();
    
    this.metrics.requests.total++;
    this.metrics.requests.responseTime.push({
      time: responseTime,
      timestamp: now
    });

    if (statusCode >= 400) {
      this.metrics.requests.errors++;
    }

    // Manter apenas último minuto
    this.metrics.requests.lastMinute.push({
      timestamp: now,
      statusCode,
      responseTime
    });

    this.cleanOldMetrics();
    this.checkAlerts();
  }

  /**
   * Registrar métrica de banco de dados
   */
  recordDatabaseQuery(duration, success = true) {
    this.metrics.database.queries++;
    
    if (!success) {
      this.metrics.database.errors++;
    }

    if (duration > 1000) { // Queries lentas > 1s
      this.metrics.database.slowQueries.push({
        duration,
        timestamp: Date.now()
      });
    }

    this.checkAlerts();
  }

  /**
   * Registrar métrica do WhatsApp
   */
  recordWhatsAppEvent(type, success = true) {
    if (type === 'message') {
      this.metrics.whatsapp.messages++;
    } else if (type === 'connection') {
      this.metrics.whatsapp.connections++;
    }

    if (!success) {
      this.metrics.whatsapp.errors++;
    }

    this.checkAlerts();
  }

  /**
   * Coletar métricas do sistema
   */
  collectSystemMetrics() {
    const now = Date.now();
    
    // Memória
    const memUsage = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const memoryUsage = (totalMem - freeMem) / totalMem;

    this.metrics.system.memory.push({
      usage: memoryUsage,
      rss: memUsage.rss,
      heapUsed: memUsage.heapUsed,
      heapTotal: memUsage.heapTotal,
      timestamp: now
    });

    // CPU (aproximação)
    const cpus = os.cpus();
    let totalIdle = 0;
    let totalTick = 0;

    cpus.forEach(cpu => {
      for (let type in cpu.times) {
        totalTick += cpu.times[type];
      }
      totalIdle += cpu.times.idle;
    });

    const cpuUsage = 1 - (totalIdle / totalTick);
    this.metrics.system.cpu.push({
      usage: cpuUsage,
      cores: cpus.length,
      timestamp: now
    });

    this.checkAlerts();
  }

  /**
   * Limpar métricas antigas
   */
  cleanOldMetrics() {
    const oneHourAgo = Date.now() - (60 * 60 * 1000);
    const oneMinuteAgo = Date.now() - (60 * 1000);

    // Limpar requisições do último minuto
    this.metrics.requests.lastMinute = this.metrics.requests.lastMinute
      .filter(req => req.timestamp > oneMinuteAgo);

    // Limpar métricas de sistema antigas
    this.metrics.system.memory = this.metrics.system.memory
      .filter(m => m.timestamp > oneHourAgo);
    
    this.metrics.system.cpu = this.metrics.system.cpu
      .filter(c => c.timestamp > oneHourAgo);

    // Limpar queries lentas antigas
    this.metrics.database.slowQueries = this.metrics.database.slowQueries
      .filter(q => q.timestamp > oneHourAgo);

    // Limpar tempos de resposta antigos
    this.metrics.requests.responseTime = this.metrics.requests.responseTime
      .filter(r => r.timestamp > oneHourAgo);
  }

  /**
   * Verificar se alertas devem ser enviados
   */
  checkAlerts() {
    const now = Date.now();
    
    // Cooldown de alertas
    if (this.metrics.alerts.lastAlert && 
        (now - this.metrics.alerts.lastAlert) < this.alertCooldown) {
      return;
    }

    const alerts = [];

    // Verificar taxa de erro
    const errorRate = this.getErrorRate();
    if (errorRate > this.thresholds.errorRate) {
      alerts.push({
        type: 'HIGH_ERROR_RATE',
        message: `Taxa de erro alta: ${(errorRate * 100).toFixed(2)}%`,
        severity: 'critical',
        value: errorRate,
        threshold: this.thresholds.errorRate
      });
    }

    // Verificar tempo de resposta
    const avgResponseTime = this.getAverageResponseTime();
    if (avgResponseTime > this.thresholds.responseTime) {
      alerts.push({
        type: 'HIGH_RESPONSE_TIME',
        message: `Tempo de resposta alto: ${avgResponseTime}ms`,
        severity: 'warning',
        value: avgResponseTime,
        threshold: this.thresholds.responseTime
      });
    }

    // Verificar uso de memória
    const memoryUsage = this.getCurrentMemoryUsage();
    if (memoryUsage > this.thresholds.memoryUsage) {
      alerts.push({
        type: 'HIGH_MEMORY_USAGE',
        message: `Uso de memória alto: ${(memoryUsage * 100).toFixed(2)}%`,
        severity: 'warning',
        value: memoryUsage,
        threshold: this.thresholds.memoryUsage
      });
    }

    // Verificar requests por minuto
    const requestsPerMinute = this.metrics.requests.lastMinute.length;
    if (requestsPerMinute > this.thresholds.requestsPerMinute) {
      alerts.push({
        type: 'HIGH_REQUEST_RATE',
        message: `Muitas requisições por minuto: ${requestsPerMinute}`,
        severity: 'warning',
        value: requestsPerMinute,
        threshold: this.thresholds.requestsPerMinute
      });
    }

    if (alerts.length > 0) {
      this.sendAlerts(alerts);
      this.metrics.alerts.lastAlert = now;
      this.metrics.alerts.sent += alerts.length;
    }
  }

  /**
   * Enviar alertas
   */
  async sendAlerts(alerts) {
    for (const alert of alerts) {
      logger.warn('Alert triggered', alert);
      
      // Enviar email se configurado
      if (this.emailTransporter && process.env.ALERT_EMAIL) {
        try {
          await this.sendEmailAlert(alert);
        } catch (error) {
          logError(error, { context: 'Email alert sending' });
        }
      }

      // Webhook (se configurado)
      if (process.env.ALERT_WEBHOOK_URL) {
        try {
          await this.sendWebhookAlert(alert);
        } catch (error) {
          logError(error, { context: 'Webhook alert sending' });
        }
      }
    }
  }

  /**
   * Enviar alerta por email
   */
  async sendEmailAlert(alert) {
    const subject = `[${alert.severity.toUpperCase()}] ${alert.type} - Sistema CRM`;
    const html = `
      <h2>Alerta do Sistema CRM</h2>
      <p><strong>Tipo:</strong> ${alert.type}</p>
      <p><strong>Severidade:</strong> ${alert.severity}</p>
      <p><strong>Mensagem:</strong> ${alert.message}</p>
      <p><strong>Valor Atual:</strong> ${alert.value}</p>
      <p><strong>Limite:</strong> ${alert.threshold}</p>
      <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
      
      <h3>Métricas Atuais:</h3>
      <ul>
        <li>Total de Requisições: ${this.metrics.requests.total}</li>
        <li>Taxa de Erro: ${(this.getErrorRate() * 100).toFixed(2)}%</li>
        <li>Tempo Médio de Resposta: ${this.getAverageResponseTime()}ms</li>
        <li>Uso de Memória: ${(this.getCurrentMemoryUsage() * 100).toFixed(2)}%</li>
      </ul>
    `;

    await this.emailTransporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: process.env.ALERT_EMAIL,
      subject,
      html
    });
  }

  /**
   * Enviar alerta via webhook
   */
  async sendWebhookAlert(alert) {
    const axios = require('axios');
    
    const payload = {
      alert,
      timestamp: new Date().toISOString(),
      metrics: this.getMetricsSummary()
    };

    await axios.post(process.env.ALERT_WEBHOOK_URL, payload, {
      timeout: 5000,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'CRM-Monitoring-System'
      }
    });
  }

  /**
   * Calcular taxa de erro
   */
  getErrorRate() {
    if (this.metrics.requests.total === 0) return 0;
    return this.metrics.requests.errors / this.metrics.requests.total;
  }

  /**
   * Calcular tempo médio de resposta
   */
  getAverageResponseTime() {
    const recentResponses = this.metrics.requests.responseTime
      .filter(r => r.timestamp > (Date.now() - 5 * 60 * 1000)); // Últimos 5 minutos
    
    if (recentResponses.length === 0) return 0;
    
    const total = recentResponses.reduce((sum, r) => sum + r.time, 0);
    return Math.round(total / recentResponses.length);
  }

  /**
   * Obter uso atual de memória
   */
  getCurrentMemoryUsage() {
    const recent = this.metrics.system.memory
      .filter(m => m.timestamp > (Date.now() - 60 * 1000)); // Último minuto
    
    if (recent.length === 0) return 0;
    
    const latest = recent[recent.length - 1];
    return latest.usage;
  }

  /**
   * Obter resumo das métricas
   */
  getMetricsSummary() {
    return {
      requests: {
        total: this.metrics.requests.total,
        errors: this.metrics.requests.errors,
        errorRate: this.getErrorRate(),
        avgResponseTime: this.getAverageResponseTime(),
        requestsLastMinute: this.metrics.requests.lastMinute.length
      },
      system: {
        memoryUsage: this.getCurrentMemoryUsage(),
        cpuCores: os.cpus().length,
        uptime: process.uptime()
      },
      database: {
        totalQueries: this.metrics.database.queries,
        errors: this.metrics.database.errors,
        slowQueries: this.metrics.database.slowQueries.length
      },
      whatsapp: {
        messages: this.metrics.whatsapp.messages,
        errors: this.metrics.whatsapp.errors,
        connections: this.metrics.whatsapp.connections
      },
      alerts: {
        totalSent: this.metrics.alerts.sent,
        lastAlert: this.metrics.alerts.lastAlert
      }
    };
  }

  /**
   * Iniciar coleta automática de métricas
   */
  startMetricsCollection() {
    // Coletar métricas do sistema a cada 30 segundos
    setInterval(() => {
      this.collectSystemMetrics();
    }, 30000);

    // Limpar métricas antigas a cada 5 minutos
    setInterval(() => {
      this.cleanOldMetrics();
    }, 5 * 60 * 1000);

    logger.info('Sistema de monitoramento iniciado');
  }

  /**
   * Middleware para Express
   */
  getExpressMiddleware() {
    return (req, res, next) => {
      const startTime = Date.now();
      
      const originalSend = res.send;
      res.send = function(data) {
        const responseTime = Date.now() - startTime;
        monitoringService.recordRequest(responseTime, res.statusCode);
        originalSend.call(this, data);
      };

      next();
    };
  }

  /**
   * Gerar relatório de saúde
   */
  getHealthReport() {
    const summary = this.getMetricsSummary();
    
    return {
      status: this.getOverallHealth(),
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      metrics: summary,
      thresholds: this.thresholds
    };
  }

  /**
   * Determinar saúde geral do sistema
   */
  getOverallHealth() {
    const errorRate = this.getErrorRate();
    const avgResponseTime = this.getAverageResponseTime();
    const memoryUsage = this.getCurrentMemoryUsage();

    if (errorRate > this.thresholds.errorRate || 
        avgResponseTime > this.thresholds.responseTime ||
        memoryUsage > this.thresholds.memoryUsage) {
      return 'unhealthy';
    }

    if (errorRate > this.thresholds.errorRate * 0.5 || 
        avgResponseTime > this.thresholds.responseTime * 0.7 ||
        memoryUsage > this.thresholds.memoryUsage * 0.8) {
      return 'degraded';
    }

    return 'healthy';
  }
}

// Instância singleton
const monitoringService = new MonitoringService();

module.exports = {
  monitoringService,
  MonitoringService
};