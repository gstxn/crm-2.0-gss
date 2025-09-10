const express = require('express');
const router = express.Router();
const { advancedRateLimiter } = require('../middleware/rateLimiter');
const { authenticateToken } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/admin/requireAdmin');

// Middleware de autenticação para todas as rotas
router.use(authenticateToken);
// Obter estatísticas de rate limit do usuário atual
router.get('/my-stats', async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const stats = await advancedRateLimiter.getUserStats(userId);
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas de rate limit:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// Verificar limite para ação específica
router.post('/check-limit', async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { action, timeWindow } = req.body;
    
    if (!action) {
      return res.status(400).json({
        success: false,
        message: 'Ação é obrigatória'
      });
    }
    
    const result = await advancedRateLimiter.checkUserLimit(userId, action, timeWindow || 'minute');
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Erro ao verificar limite:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// Verificar limite para número de telefone
router.post('/check-phone-limit', async (req, res) => {
  try {
    const { phoneNumber, timeWindow } = req.body;
    
    if (!phoneNumber) {
      return res.status(400).json({
        success: false,
        message: 'Número de telefone é obrigatório'
      });
    }
    
    const result = await advancedRateLimiter.checkPhoneLimit(phoneNumber, timeWindow || 'hour');
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Erro ao verificar limite do telefone:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// Verificar se pode fazer disparo em massa
router.post('/check-bulk-limit', async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { contactCount } = req.body;
    
    const result = await advancedRateLimiter.checkBulkDispatchLimit(userId, contactCount || 0);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Erro ao verificar limite de disparo em massa:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// === ROTAS ADMINISTRATIVAS ===

// Obter estatísticas de qualquer usuário (admin)
router.get('/admin/user-stats/:userId', requireAdmin('ADMIN'), async (req, res) => {
  try {
    const { userId } = req.params;
    const stats = await advancedRateLimiter.getUserStats(userId);
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas do usuário:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// Resetar limites de usuário (admin)
router.post('/admin/reset-user-limits', requireAdmin('ADMIN'), async (req, res) => {
  try {
    const { userId, action } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'ID do usuário é obrigatório'
      });
    }
    
    const result = await advancedRateLimiter.resetUserLimits(userId, action);
    
    res.json({
      success: true,
      message: `Limites resetados para usuário ${userId}`,
      data: result
    });
  } catch (error) {
    console.error('Erro ao resetar limites:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// Obter configurações atuais de rate limit (admin)
router.get('/admin/config', requireAdmin('ADMIN'), async (req, res) => {
  try {
    const config = {
      limits: advancedRateLimiter.limits,
      windows: {
        minute: '60 segundos',
        hour: '1 hora',
        day: '24 horas'
      },
      description: {
        whatsapp: {
          perMinute: 'Mensagens WhatsApp por minuto por usuário',
          perHour: 'Mensagens WhatsApp por hora por usuário',
          perDay: 'Mensagens WhatsApp por dia por usuário'
        },
        bulk: {
          perHour: 'Disparos em massa por hora por usuário',
          perDay: 'Disparos em massa por dia por usuário',
          maxContactsPerDispatch: 'Máximo de contatos por disparo'
        },
        phoneNumber: {
          perHour: 'Mensagens por hora para o mesmo número',
          perDay: 'Mensagens por dia para o mesmo número'
        }
      }
    };
    
    res.json({
      success: true,
      data: config
    });
  } catch (error) {
    console.error('Erro ao obter configurações:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// Obter estatísticas gerais do sistema (admin)
router.get('/admin/system-stats', requireAdmin('ADMIN'), async (req, res) => {
  try {
    const redis = advancedRateLimiter.redis;
    
    // Obter todas as chaves de rate limit
    const keys = await redis.keys('rate_limit:*');
    
    // Agrupar por tipo
    const stats = {
      totalKeys: keys.length,
      userLimits: keys.filter(k => k.includes('rate_limit:user:')).length,
      phoneLimits: keys.filter(k => k.includes('rate_limit:phone:')).length,
      activeUsers: new Set(
        keys
          .filter(k => k.includes('rate_limit:user:'))
          .map(k => k.split(':')[2])
      ).size,
      activePhones: new Set(
        keys
          .filter(k => k.includes('rate_limit:phone:'))
          .map(k => k.split(':')[2])
      ).size
    };
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas do sistema:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// Limpar todos os rate limits (admin - usar com cuidado)
router.post('/admin/clear-all-limits', requireAdmin('SUPERADMIN'), async (req, res) => {
  try {
    const { confirm } = req.body;
    
    if (confirm !== 'CLEAR_ALL_RATE_LIMITS') {
      return res.status(400).json({
        success: false,
        message: 'Confirmação necessária. Envie confirm: "CLEAR_ALL_RATE_LIMITS"'
      });
    }
    
    const redis = advancedRateLimiter.redis;
    const keys = await redis.keys('rate_limit:*');
    
    if (keys.length > 0) {
      await redis.del(...keys);
    }
    
    res.json({
      success: true,
      message: `${keys.length} rate limits removidos`,
      data: { deletedKeys: keys.length }
    });
  } catch (error) {
    console.error('Erro ao limpar rate limits:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

module.exports = router;