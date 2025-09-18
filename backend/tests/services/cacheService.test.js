const CacheService = require('../../services/cacheService');

describe('CacheService', () => {
  beforeEach(() => {
    // Limpar cache antes de cada teste
    CacheService.clearAllCache();
  });

  describe('Dashboard cache methods', () => {
    it('deve armazenar e recuperar estatísticas do dashboard', () => {
      const stats = { totalClientes: 100, totalOportunidades: 50 };

      CacheService.setDashboardStats(stats);
      const result = CacheService.getDashboardStats();

      expect(result).toEqual(stats);
    });

    it('deve retornar undefined para dados inexistentes', () => {
      const result = CacheService.getDashboardStats();
      expect(result).toBeUndefined();
    });

    it('deve armazenar e recuperar atividades recentes', () => {
      const activities = [{ id: 1, action: 'created' }, { id: 2, action: 'updated' }];

      CacheService.setRecentActivities(activities);
      const result = CacheService.getRecentActivities();

      expect(result).toEqual(activities);
    });
  });

  describe('Data cache methods', () => {
    it('deve armazenar e recuperar médicos', () => {
      const medicos = [{ id: 1, nome: 'Dr. João' }, { id: 2, nome: 'Dra. Maria' }];
      const key = 'all';

      CacheService.setMedicos(key, medicos);
      const result = CacheService.getMedicos(key);

      expect(result).toEqual(medicos);
    });

    it('deve armazenar e recuperar clientes', () => {
      const clientes = [{ id: 1, nome: 'Cliente A' }, { id: 2, nome: 'Cliente B' }];
      const key = 'active';

      CacheService.setClientes(key, clientes);
      const result = CacheService.getClientes(key);

      expect(result).toEqual(clientes);
    });

    it('deve armazenar e recuperar oportunidades', () => {
      const oportunidades = [{ id: 1, titulo: 'Oportunidade A' }];
      const key = 'pending';

      CacheService.setOportunidades(key, oportunidades);
      const result = CacheService.getOportunidades(key);

      expect(result).toEqual(oportunidades);
    });
  });

  describe('Static cache methods', () => {
    it('deve armazenar e recuperar especialidades', () => {
      const especialidades = ['Cardiologia', 'Pediatria', 'Neurologia'];

      CacheService.setEspecialidades(especialidades);
      const result = CacheService.getEspecialidades();

      expect(result).toEqual(especialidades);
    });

    it('deve armazenar e recuperar cidades', () => {
      const cidades = ['São Paulo', 'Rio de Janeiro', 'Belo Horizonte'];

      CacheService.setCidades(cidades);
      const result = CacheService.getCidades();

      expect(result).toEqual(cidades);
    });
  });

  describe('Utility methods', () => {
    it('deve gerar chave de cache para queries complexas', () => {
      const prefix = 'medicos';
      const params = { especialidade: 'cardiologia', cidade: 'sao-paulo' };

      const key = CacheService.generateKey(prefix, params);

      expect(key).toContain(prefix);
      expect(typeof key).toBe('string');
    });

    it('deve retornar estatísticas do cache', () => {
      const stats = CacheService.getStats();

      expect(stats).toHaveProperty('dashboard');
      expect(stats).toHaveProperty('data');
      expect(stats).toHaveProperty('static');
    });
  });

  describe('Cache clearing methods', () => {
    it('deve limpar cache do dashboard', () => {
      const stats = { totalClientes: 100 };
      const activities = [{ id: 1, action: 'test' }];
      
      CacheService.setDashboardStats(stats);
      CacheService.setRecentActivities(activities);
      
      expect(CacheService.getDashboardStats()).toEqual(stats);
      expect(CacheService.getRecentActivities()).toEqual(activities);
      
      CacheService.clearDashboardCache();
      
      expect(CacheService.getDashboardStats()).toBeUndefined();
      expect(CacheService.getRecentActivities()).toBeUndefined();
    });

    it('deve limpar cache de dados', () => {
      const medicos = [{ id: 1, nome: 'Dr. João' }];
      const clientes = [{ id: 1, nome: 'Cliente A' }];
      
      CacheService.setMedicos('all', medicos);
      CacheService.setClientes('active', clientes);
      
      expect(CacheService.getMedicos('all')).toEqual(medicos);
      expect(CacheService.getClientes('active')).toEqual(clientes);
      
      CacheService.clearDataCache();
      
      expect(CacheService.getMedicos('all')).toBeUndefined();
      expect(CacheService.getClientes('active')).toBeUndefined();
    });

    it('deve limpar cache estático', () => {
      const especialidades = ['Cardiologia'];
      const cidades = ['São Paulo'];
      
      CacheService.setEspecialidades(especialidades);
      CacheService.setCidades(cidades);
      
      expect(CacheService.getEspecialidades()).toEqual(especialidades);
      expect(CacheService.getCidades()).toEqual(cidades);
      
      CacheService.clearStaticCache();
      
      expect(CacheService.getEspecialidades()).toBeUndefined();
      expect(CacheService.getCidades()).toBeUndefined();
    });
  });

  describe('Cache integration', () => {
    it('deve limpar todo o cache', () => {
      // Configurar dados em todos os tipos de cache
      CacheService.setDashboardStats({ totalClientes: 100 });
      CacheService.setMedicos('all', [{ id: 1, nome: 'Dr. João' }]);
      CacheService.setEspecialidades(['Cardiologia']);
      
      // Verificar que os dados estão armazenados
      expect(CacheService.getDashboardStats()).toBeTruthy();
      expect(CacheService.getMedicos('all')).toBeTruthy();
      expect(CacheService.getEspecialidades()).toBeTruthy();
      
      // Limpar todo o cache
      CacheService.clearAllCache();
      
      // Verificar que todos os dados foram removidos
      expect(CacheService.getDashboardStats()).toBeUndefined();
      expect(CacheService.getMedicos('all')).toBeUndefined();
      expect(CacheService.getEspecialidades()).toBeUndefined();
    });
  });
});