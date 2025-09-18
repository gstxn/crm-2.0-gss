const jwt = require('jsonwebtoken');
const { authenticateToken, authorize, requireAdmin } = require('../../middleware/auth');
const User = require('../../models/User');

// Mock do modelo User
jest.mock('../../models/User');

describe('Auth Middleware', () => {
  let req, res, next;

  beforeEach(() => {
    req = {
      headers: {},
      user: null
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    next = jest.fn();
  });

  describe('authenticateToken', () => {
    it('deve retornar 401 se não houver token', async () => {
      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Acesso negado. Token não fornecido.'
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('deve retornar 401 se o token for inválido', async () => {
      req.headers.authorization = 'Bearer invalid-token';

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Token inválido.'
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('deve autenticar usuário com token válido', async () => {
      const userId = 'user123';
      const token = jwt.sign({ userId }, process.env.JWT_SECRET);
      const mockUser = {
        _id: userId,
        nome: 'Test User',
        email: 'test@test.com',
        role: 'user'
      };

      req.headers.authorization = `Bearer ${token}`;
      // Mock do User.findById com método select
      User.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue(mockUser)
      });

      await authenticateToken(req, res, next);

      expect(req.user).toEqual(mockUser);
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('deve retornar 401 se usuário não for encontrado', async () => {
      const token = jwt.sign({ id: 'nonexistent' }, 'test-jwt-secret');
      req.headers.authorization = `Bearer ${token}`;

      // Mock do User.findById com método select que retorna null
      User.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue(null)
      });

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Token inválido. Usuário não encontrado.'
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('authorize', () => {
    it('deve permitir acesso para role autorizada', () => {
      req.user = { role: 'admin' };
      const middleware = authorize(['admin', 'user']);

      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('deve negar acesso para role não autorizada', () => {
      req.user = { id: '1', role: 'user' };
      const middleware = authorize(['admin']);

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Acesso negado. Permissões insuficientes.',
        required_roles: ['admin'],
        user_role: 'user'
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('deve negar acesso se usuário não estiver autenticado', () => {
      req.user = null;
      const middleware = authorize(['admin']);

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Usuário não autenticado.'
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('requireAdmin', () => {
    it('deve permitir acesso para admin', () => {
      req.user = { role: 'admin' };

      requireAdmin(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('deve negar acesso para não-admin', () => {
      req.user = { role: 'user' };

      requireAdmin(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Acesso negado. Apenas administradores.'
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('deve negar acesso se usuário não estiver autenticado', () => {
      req.user = null;

      requireAdmin(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Usuário não autenticado.'
      });
      expect(next).not.toHaveBeenCalled();
    });
  });
});