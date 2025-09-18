import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  RefreshCw,
  Activity,
  Database,
  Server,
  AlertTriangle,
} from 'lucide-react';
import './MonitoringDashboard.css';

const MonitoringDashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [healthReport, setHealthReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);

  const fetchMetrics = async () => {
    try {
      setLoading(true);
      const [metricsResponse, healthResponse] = await Promise.all([
        fetch('/api/metrics'),
        fetch('/api/health/report'),
      ]);

      if (!metricsResponse.ok || !healthResponse.ok) {
        throw new Error('Falha ao carregar dados de monitoramento');
      }

      const metricsData = await metricsResponse.json();
      const healthData = await healthResponse.json();

      setMetrics(metricsData.data);
      setHealthReport(healthData.data);
      setLastUpdate(new Date());
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000); // Atualiza a cada 30 segundos
    return () => clearInterval(interval);
  }, []);

  const formatBytes = bytes => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatUptime = seconds => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${days}d ${hours}h ${minutes}m`;
  };

  if (loading && !metrics) {
    return (
      <div className='flex items-center justify-center h-64'>
        <RefreshCw className='animate-spin h-8 w-8' />
        <span className='ml-2'>Carregando métricas...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant='destructive'>
        <AlertTriangle className='h-4 w-4' />
        <AlertDescription>
          Erro ao carregar dados de monitoramento: {error}
          <Button
            variant='outline'
            size='sm'
            className='ml-2'
            onClick={fetchMetrics}
          >
            Tentar novamente
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className='monitoring-dashboard'>
      {/* Header */}
      <div className='monitoring-header'>
        <h2 className='monitoring-title'>Dashboard de Monitoramento</h2>
        <div className='monitoring-controls'>
          <span className='last-update'>
            Última atualização: {lastUpdate?.toLocaleTimeString()}
          </span>
          <button
            className={`refresh-button ${loading ? 'loading' : ''}`}
            onClick={fetchMetrics}
            disabled={loading}
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'loading-spinner' : ''}`}
            />
            Atualizar
          </button>
        </div>
      </div>

      {/* Status Geral */}
      {healthReport && (
        <div className='status-card'>
          <div className='status-header'>
            <h3 className='status-title'>
              <Activity className='h-5 w-5' />
              Status do Sistema
            </h3>
          </div>
          <div className='status-content'>
            <div className='status-info'>
              <span className={`status-badge ${healthReport.status}`}>
                {healthReport.status.toUpperCase()}
              </span>
              <span>Uptime: {formatUptime(healthReport.uptime)}</span>
              {healthReport.alerts?.length > 0 && (
                <span className='status-badge critical'>
                  {healthReport.alerts.length} alertas ativos
                </span>
              )}
            </div>

            {healthReport.alerts?.length > 0 && (
              <div className='alerts-section'>
                <h4 className='alerts-title'>Alertas Ativos:</h4>
                {healthReport.alerts.map((alert, index) => (
                  <div key={index} className='alert-item'>
                    <div className='alert-content'>
                      <AlertTriangle className='h-4 w-4' />
                      <div className='alert-message'>
                        <strong>{alert.type}:</strong> {alert.message}
                        <br />
                        <small>
                          Valor: {alert.value} | Threshold: {alert.threshold}
                        </small>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Métricas Grid */}
      {metrics && (
        <div className='metrics-grid'>
          {/* Métricas de Requisições */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center'>
                <Server className='h-5 w-5 mr-2' />
                Requisições HTTP
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-2'>
              <div className='flex justify-between'>
                <span>Total:</span>
                <span className='font-semibold'>
                  {metrics.requests?.total || 0}
                </span>
              </div>
              <div className='flex justify-between'>
                <span>Sucessos (2xx):</span>
                <span className='font-semibold text-green-600'>
                  {metrics.requests?.success || 0}
                </span>
              </div>
              <div className='flex justify-between'>
                <span>Erros (4xx/5xx):</span>
                <span className='font-semibold text-red-600'>
                  {metrics.requests?.errors || 0}
                </span>
              </div>
              <div className='flex justify-between'>
                <span>Tempo médio:</span>
                <span className='font-semibold'>
                  {metrics.requests?.avgResponseTime || 0}ms
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Métricas do Sistema */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center'>
                <Activity className='h-5 w-5 mr-2' />
                Sistema
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-2'>
              <div className='flex justify-between'>
                <span>CPU:</span>
                <span className='font-semibold'>
                  {metrics.system?.cpuUsage?.toFixed(1) || 0}%
                </span>
              </div>
              <div className='flex justify-between'>
                <span>Memória:</span>
                <span className='font-semibold'>
                  {formatBytes(metrics.system?.memoryUsage?.used || 0)} /
                  {formatBytes(metrics.system?.memoryUsage?.total || 0)}
                </span>
              </div>
              <div className='flex justify-between'>
                <span>Uso de memória:</span>
                <span className='font-semibold'>
                  {(
                    (metrics.system?.memoryUsage?.used /
                      metrics.system?.memoryUsage?.total) *
                    100
                  )?.toFixed(1) || 0}
                  %
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Métricas do Banco de Dados */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center'>
                <Database className='h-5 w-5 mr-2' />
                Banco de Dados
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-2'>
              <div className='flex justify-between'>
                <span>Conexões ativas:</span>
                <span className='font-semibold'>
                  {metrics.database?.activeConnections || 0}
                </span>
              </div>
              <div className='flex justify-between'>
                <span>Queries executadas:</span>
                <span className='font-semibold'>
                  {metrics.database?.totalQueries || 0}
                </span>
              </div>
              <div className='flex justify-between'>
                <span>Tempo médio:</span>
                <span className='font-semibold'>
                  {metrics.database?.avgQueryTime || 0}ms
                </span>
              </div>
              <div className='flex justify-between'>
                <span>Queries lentas:</span>
                <span className='font-semibold text-yellow-600'>
                  {metrics.database?.slowQueries || 0}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Métricas do WhatsApp */}
          {metrics.whatsapp && (
            <Card>
              <CardHeader>
                <CardTitle>WhatsApp API</CardTitle>
              </CardHeader>
              <CardContent className='space-y-2'>
                <div className='flex justify-between'>
                  <span>Mensagens enviadas:</span>
                  <span className='font-semibold'>
                    {metrics.whatsapp.messagesSent || 0}
                  </span>
                </div>
                <div className='flex justify-between'>
                  <span>Mensagens recebidas:</span>
                  <span className='font-semibold'>
                    {metrics.whatsapp.messagesReceived || 0}
                  </span>
                </div>
                <div className='flex justify-between'>
                  <span>Falhas de envio:</span>
                  <span className='font-semibold text-red-600'>
                    {metrics.whatsapp.sendFailures || 0}
                  </span>
                </div>
                <div className='flex justify-between'>
                  <span>Status da conexão:</span>
                  <Badge
                    className={
                      metrics.whatsapp.connectionStatus === 'connected'
                        ? 'bg-green-500'
                        : 'bg-red-500'
                    }
                  >
                    {metrics.whatsapp.connectionStatus || 'unknown'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};

export default MonitoringDashboard;
