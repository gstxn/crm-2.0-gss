// Script para popular um quadro Kanban de demonstração
const dotenv = require('dotenv');
const connectDB = require('../config/database');
const KanbanBoard = require('../models/KanbanBoard');
const KanbanList = require('../models/KanbanList');
const KanbanCard = require('../models/KanbanCard');
const User = require('../models/User');

dotenv.config();

async function seed() {
  await connectDB();

  // Verifica se já existe um board seedado
  const exists = await KanbanBoard.findOne({ title: 'Operações – Kanban' });
  if (exists) {
    console.log('Quadro padrão já existente. Nada a fazer.');
    process.exit(0);
  }

  // Busca um usuário existente para ser o owner
  let owner = await User.findOne();
  if (!owner) {
    // Se não há usuários, cria um usuário demo
    owner = await User.create({
      name: 'Demo User',
      email: 'demo@kanban.com',
      password: 'demo123',
      role: 'user'
    });
  }

  const board = await KanbanBoard.create({
    title: 'Operações – Kanban',
    description: 'Quadro de demonstração do sistema Kanban',
    owner: owner._id,
    archived: false,
  });

  // Cria listas
  const listsData = [
    { title: 'A Fazer', position: 1 },
    { title: 'Em Progresso', position: 2 },
    { title: 'Concluído', position: 3 },
  ];

  const lists = await Promise.all(
    listsData.map((l) =>
      KanbanList.create({ ...l, board: board._id })
    )
  );

  // Cria cards demo com funcionalidades avançadas
  await KanbanCard.create([
    {
      title: 'Configurar ambiente de desenvolvimento',
      description: 'Garantir que o projeto roda localmente com todas as dependências instaladas e configuradas corretamente',
      list: lists[0]._id,
      board: board._id,
      position: 1,
      priority: 'high',
      type: 'task',
      labels: [{ name: 'Setup', color: 'blue' }, { name: 'Urgente', color: 'red' }],
      assignees: ['João Silva', 'Maria Santos'],
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 dias
    },
    {
      title: 'Implementar sistema de autenticação',
      description: 'Adicionar login, logout e controle de sessões para usuários',
      list: lists[0]._id,
      board: board._id,
      position: 2,
      priority: 'medium',
      type: 'feature',
      labels: [{ name: 'Backend', color: 'green' }, { name: 'Segurança', color: 'orange' }],
      assignees: ['Pedro Costa'],
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 dias
    },
    {
      title: 'Corrigir bug no drag and drop',
      description: 'Cards não estão sendo movidos corretamente entre colunas',
      list: lists[0]._id,
      board: board._id,
      position: 3,
      priority: 'high',
      type: 'bug',
      labels: [{ name: 'Bug', color: 'red' }, { name: 'Frontend', color: 'purple' }],
      assignees: ['Ana Oliveira'],
      dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), // 1 dia
    },
    {
      title: 'Implementar Kanban avançado',
      description: 'Adicionar funcionalidades como labels, avatares e indicadores visuais',
      list: lists[1]._id,
      board: board._id,
      position: 1,
      priority: 'medium',
      type: 'improvement',
      labels: [{ name: 'UI/UX', color: 'pink' }, { name: 'Kanban', color: 'blue' }],
      assignees: ['Carlos Lima', 'Sofia Rodrigues', 'Bruno Alves'],
      dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 dias
    },
    {
      title: 'Otimizar performance do dashboard',
      description: 'Melhorar tempo de carregamento e responsividade da interface',
      list: lists[1]._id,
      board: board._id,
      position: 2,
      priority: 'low',
      type: 'improvement',
      labels: [{ name: 'Performance', color: 'yellow' }, { name: 'Frontend', color: 'purple' }],
      assignees: ['Rafael Mendes'],
      dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 dias
    },
    {
      title: 'Documentação da API',
      description: 'Criar documentação completa dos endpoints da API REST',
      list: lists[2]._id,
      board: board._id,
      position: 1,
      priority: 'low',
      type: 'task',
      labels: [{ name: 'Docs', color: 'gray' }, { name: 'API', color: 'green' }],
      assignees: ['Lucia Fernandes'],
      dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 dias atrás (overdue)
    },
  ]);

  console.log('Seed Kanban concluído!');
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});