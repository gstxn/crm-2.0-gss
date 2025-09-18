// Script de inicialização do MongoDB para Docker
// Este script é executado quando o container MongoDB é criado pela primeira vez

// Conectar ao banco de dados
db = db.getSiblingDB('crm_database');

// Criar usuário da aplicação
db.createUser({
  user: 'crm_user',
  pwd: 'crm_password_123',
  roles: [
    {
      role: 'readWrite',
      db: 'crm_database'
    }
  ]
});

// Criar coleções básicas com validação
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['nome', 'email', 'senha'],
      properties: {
        nome: {
          bsonType: 'string',
          description: 'Nome é obrigatório e deve ser uma string'
        },
        email: {
          bsonType: 'string',
          pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
          description: 'Email deve ter formato válido'
        },
        senha: {
          bsonType: 'string',
          minLength: 6,
          description: 'Senha deve ter pelo menos 6 caracteres'
        },
        cpf: {
          bsonType: 'string',
          description: 'CPF deve ser uma string'
        },
        ativo: {
          bsonType: 'bool',
          description: 'Status ativo deve ser boolean'
        },
        criadoEm: {
          bsonType: 'date',
          description: 'Data de criação'
        }
      }
    }
  }
});

db.createCollection('clientes', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['nome', 'email'],
      properties: {
        nome: {
          bsonType: 'string',
          description: 'Nome é obrigatório'
        },
        email: {
          bsonType: 'string',
          pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
          description: 'Email deve ter formato válido'
        },
        telefone: {
          bsonType: 'string',
          description: 'Telefone deve ser uma string'
        },
        empresa: {
          bsonType: 'string',
          description: 'Empresa deve ser uma string'
        }
      }
    }
  }
});

db.createCollection('medicos');
db.createCollection('oportunidades');
db.createCollection('whatsappmessages');
db.createCollection('configuracoes');
db.createCollection('templates');
db.createCollection('disparologs');

// Criar índices para performance
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ cpf: 1 }, { unique: true, sparse: true });
db.clientes.createIndex({ email: 1 }, { unique: true });
db.clientes.createIndex({ nome: 1 });
db.medicos.createIndex({ crm: 1 }, { unique: true, sparse: true });
db.medicos.createIndex({ especialidades: 1 });
db.whatsappmessages.createIndex({ chatId: 1, timestamp: -1 });
db.whatsappmessages.createIndex({ from: 1 });
db.whatsappmessages.createIndex({ timestamp: -1 });
db.oportunidades.createIndex({ status: 1 });
db.oportunidades.createIndex({ criadoEm: -1 });

// Inserir dados iniciais
db.configuracoes.insertMany([
  {
    chave: 'sistema_inicializado',
    valor: true,
    categoria: 'sistema',
    descricao: 'Indica se o sistema foi inicializado',
    criadoEm: new Date()
  },
  {
    chave: 'versao_banco',
    valor: '1.0.0',
    categoria: 'sistema',
    descricao: 'Versão do esquema do banco de dados',
    criadoEm: new Date()
  },
  {
    chave: 'whatsapp_configurado',
    valor: false,
    categoria: 'whatsapp',
    descricao: 'Indica se o WhatsApp foi configurado',
    criadoEm: new Date()
  }
]);

// Template padrão de mensagem
db.templates.insertOne({
  nome: 'Mensagem Padrão',
  tipo: 'whatsapp',
  categoria: 'template_disparo',
  valor: {
    nome: 'Mensagem Padrão',
    tipo: 'texto',
    assunto: 'Contato Comercial',
    conteudo: 'Olá {{nome}}, tudo bem? Sou da empresa {{empresa}} e gostaria de apresentar nossos serviços.',
    variaveis: ['nome', 'empresa'],
    ativo: true
  },
  criadoEm: new Date()
});

print('✅ Banco de dados inicializado com sucesso!');
print('📊 Coleções criadas: users, clientes, medicos, oportunidades, whatsappmessages, configuracoes, templates, disparologs');
print('🔍 Índices criados para otimização de consultas');
print('📝 Dados iniciais inseridos');