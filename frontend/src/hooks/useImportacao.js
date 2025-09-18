import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

// Custom hook para gerenciar upload de arquivos
export const useFileUpload = () => {
  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleFileChange = useCallback(e => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setFileName(selectedFile.name);
      setError(null);
    }
  }, []);

  const uploadFile = useCallback(async () => {
    if (!file) {
      setError('Selecione um arquivo para importar');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('arquivo', file);

      const response = await axios.post('/api/clientes/import', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      return response.data;
    } catch (error) {
      console.error('Erro ao fazer upload do arquivo:', error);
      setError(
        error.response?.data?.message || 'Erro ao fazer upload do arquivo'
      );
      return null;
    } finally {
      setLoading(false);
    }
  }, [file]);

  const resetFile = useCallback(() => {
    setFile(null);
    setFileName('');
    setError(null);
  }, []);

  return {
    file,
    fileName,
    loading,
    error,
    handleFileChange,
    uploadFile,
    resetFile,
  };
};

// Custom hook para gerenciar mapeamento de colunas
export const useMapeamento = camposCliente => {
  const [mapeamento, setMapeamento] = useState({});
  const [sugestoesMapeamento, setSugestoesMapeamento] = useState({});
  const [presets, setPresets] = useState([]);
  const [presetSelecionado, setPresetSelecionado] = useState('');
  const [salvarPreset, setSalvarPreset] = useState(false);
  const [nomePreset, setNomePreset] = useState('');

  const inicializarMapeamento = useCallback(
    (headers, sugestoes, presetsData) => {
      setSugestoesMapeamento(sugestoes);
      setPresets(presetsData);

      // Inicializar mapeamento com sugestões
      const mapeamentoInicial = {};
      for (const header of headers) {
        mapeamentoInicial[header] = sugestoes[header] || '';
      }
      setMapeamento(mapeamentoInicial);
    },
    []
  );

  const carregarPreset = useCallback(preset => {
    setPresetSelecionado(preset);

    // Simulação de presets - em produção, carregaria do backend
    if (preset === 'padraoCRM') {
      setMapeamento({
        Nome: 'nome',
        Email: 'email',
        Telefone: 'telefone',
        Documento: 'documento',
        Empresa: 'empresa',
        Cargo: 'cargo',
        Cidade: 'cidade',
        UF: 'uf',
        Tags: 'tags',
      });
    }
  }, []);

  const atualizarMapeamento = useCallback((campo, valor) => {
    setMapeamento(prev => ({
      ...prev,
      [campo]: valor,
    }));
  }, []);

  const validarMapeamento = useCallback(() => {
    const camposObrigatorios = camposCliente.filter(campo => campo.obrigatorio);
    const mapeamentoValores = Object.values(mapeamento);

    return camposObrigatorios.every(campo =>
      mapeamentoValores.includes(campo.id)
    );
  }, [mapeamento, camposCliente]);

  const resetMapeamento = useCallback(() => {
    setMapeamento({});
    setSugestoesMapeamento({});
    setPresets([]);
    setPresetSelecionado('');
    setSalvarPreset(false);
    setNomePreset('');
  }, []);

  return {
    mapeamento,
    sugestoesMapeamento,
    presets,
    presetSelecionado,
    salvarPreset,
    nomePreset,
    inicializarMapeamento,
    carregarPreset,
    atualizarMapeamento,
    validarMapeamento,
    resetMapeamento,
    setSalvarPreset,
    setNomePreset,
  };
};

// Custom hook para gerenciar status do job de importação
export const useJobStatus = () => {
  const [jobId, setJobId] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [progresso, setProgresso] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const iniciarJob = useCallback(
    async (mapeamento, salvarPreset, nomePreset) => {
      setLoading(true);
      setError(null);
      setProgresso(0);

      try {
        const response = await axios.post('/api/clientes/import/process', {
          mapeamento,
          salvarPreset,
          nomePreset,
        });

        setJobId(response.data.jobId);
        return response.data.jobId;
      } catch (error) {
        console.error('Erro ao iniciar importação:', error);
        setError(error.response?.data?.message || 'Erro ao iniciar importação');
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const sincronizarGoogleSheets = useCallback(async () => {
    setLoading(true);
    setError(null);
    setProgresso(0);

    try {
      const response = await axios.post('/api/clientes/sync-sheets', {
        usePreset: 'googleSheets',
      });

      setJobId(response.data.jobId);
      return response.data.jobId;
    } catch (error) {
      console.error('Erro ao sincronizar com Google Sheets:', error);
      setError(
        error.response?.data?.message || 'Erro ao sincronizar com Google Sheets'
      );
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Monitorar status do job
  useEffect(() => {
    let intervalId;

    if (jobId) {
      intervalId = setInterval(async () => {
        try {
          const response = await axios.get(
            `/api/clientes/import/status/${jobId}`
          );

          // Atualizar o progresso se disponível
          if (response.data.progresso) {
            setProgresso(response.data.progresso);
          }

          if (
            response.data.status === 'concluido' ||
            response.data.status === 'erro'
          ) {
            clearInterval(intervalId);
            setResultado(response.data);
          }
        } catch (error) {
          console.error('Erro ao verificar status da importação:', error);
          setError('Erro ao verificar status da importação');
          clearInterval(intervalId);
        }
      }, 2000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [jobId]);

  const resetJob = useCallback(() => {
    setJobId(null);
    setResultado(null);
    setProgresso(0);
    setError(null);
  }, []);

  return {
    jobId,
    resultado,
    progresso,
    loading,
    error,
    iniciarJob,
    sincronizarGoogleSheets,
    resetJob,
  };
};

// Custom hook principal para gerenciar todo o fluxo de importação
export const useImportacao = () => {
  const [step, setStep] = useState(1);
  const [headers, setHeaders] = useState([]);
  const [previewLinhas, setPreviewLinhas] = useState([]);

  // Campos do modelo Cliente
  const camposCliente = [
    { id: 'nome', label: 'Nome', obrigatorio: true },
    { id: 'email', label: 'Email', obrigatorio: false },
    { id: 'telefone', label: 'Telefone', obrigatorio: false },
    { id: 'documento', label: 'Documento (CPF/CNPJ)', obrigatorio: false },
    { id: 'empresa', label: 'Empresa', obrigatorio: false },
    { id: 'cargo', label: 'Cargo', obrigatorio: false },
    { id: 'cidade', label: 'Cidade', obrigatorio: false },
    { id: 'uf', label: 'UF', obrigatorio: false },
    { id: 'tags', label: 'Tags', obrigatorio: false },
    { id: 'tipo', label: 'Tipo', obrigatorio: false },
    { id: 'observacoes', label: 'Observações', obrigatorio: false },
  ];

  const fileUpload = useFileUpload();
  const mapeamento = useMapeamento(camposCliente);
  const jobStatus = useJobStatus();

  const resetImportacao = useCallback(() => {
    setStep(1);
    setHeaders([]);
    setPreviewLinhas([]);
    fileUpload.resetFile();
    mapeamento.resetMapeamento();
    jobStatus.resetJob();
  }, [fileUpload, mapeamento, jobStatus]);

  const processarUpload = useCallback(async () => {
    const data = await fileUpload.uploadFile();
    if (data) {
      setHeaders(data.headers);
      setPreviewLinhas(data.previewLinhas);
      mapeamento.inicializarMapeamento(
        data.headers,
        data.sugestoesMapeamento,
        data.presets
      );
      setStep(2);
    }
  }, [fileUpload, mapeamento]);

  const processarMapeamento = useCallback(async () => {
    if (!mapeamento.validarMapeamento()) {
      return false;
    }

    const jobId = await jobStatus.iniciarJob(
      mapeamento.mapeamento,
      mapeamento.salvarPreset,
      mapeamento.nomePreset
    );

    if (jobId) {
      setStep(3);
      return true;
    }
    return false;
  }, [mapeamento, jobStatus]);

  const processarGoogleSheets = useCallback(async () => {
    const jobId = await jobStatus.sincronizarGoogleSheets();
    if (jobId) {
      setStep(3);
      return true;
    }
    return false;
  }, [jobStatus]);

  // Avançar para resultado quando job terminar
  useEffect(() => {
    if (jobStatus.resultado && step === 3) {
      setStep(4);
    }
  }, [jobStatus.resultado, step]);

  return {
    step,
    headers,
    previewLinhas,
    camposCliente,
    fileUpload,
    mapeamento,
    jobStatus,
    resetImportacao,
    processarUpload,
    processarMapeamento,
    processarGoogleSheets,
    setStep,
  };
};
