/* AGROCHECK - nucleo de calculos (sem dependencias, testavel em Node e no navegador) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AgroCheckCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }
  function pct(parte, total) {
    var p = num(parte), t = num(total);
    if (p === null || t === null || t <= 0) return null;
    return (p / t) * 100;
  }
  // status: 'dentro' | 'abaixo' | 'acima' | null (sem dado)
  function statusValor(valor, min, max) {
    var v = num(valor);
    if (v === null) return null;
    if (min !== null && min !== undefined && v < min) return 'abaixo';
    if (max !== null && max !== undefined && v > max) return 'acima';
    return 'dentro';
  }
  function classificar(pctConformidade) {
    var p = num(pctConformidade);
    if (p === null) return null; // sem dados: nao classificar
    if (p >= 90) return { rotulo: 'ÓTIMO', classe: 'otimo' };
    if (p >= 70) return { rotulo: 'BOM', classe: 'bom' };
    if (p >= 50) return { rotulo: 'REGULAR', classe: 'regular' };
    return { rotulo: 'RUIM', classe: 'ruim' };
  }

  // Denominador dos percentuais do tolete: configuravel pelo administrador,
  // sem presumir. 'totalAvaliado' = campo explicito; 'numGemas' = gemas do tolete.
  function denominadorTolete(amostra, config) {
    var t = (amostra && amostra.tolete) || {};
    var modo = (config && config.denominadorTolete) || 'totalAvaliado';
    return num(modo === 'numGemas' ? t.numGemas : t.totalAvaliado);
  }

  // Modulo 02 (Muda/TCPM): lista propria de amostras, ate 50 por inspecao.
  var MAX_AMOSTRAS_MUDA = 50;
  // Sem 'viaveis': campo "Gemas viaveis" removido do Modulo 02 a pedido.
  // Valores antigos ja salvos nao sao apagados nem exibidos/usados (ver migracao).
  var CAMPOS_MUDA = ['altura', 'diametro', 'totalGemas', 'brocadas', 'intumescidas', 'observacoes'];
  function amostraMudaVazia(codigo, id) {
    var a = { id: id || '', codigo: codigo || '' };
    CAMPOS_MUDA.forEach(function (c) { a[c] = ''; });
    return a;
  }
  function temDadosMuda(muda) {
    if (!muda) return false;
    // 'viaveis' legado conta so para nao perder amostra antiga na migracao;
    // nao e exibido nem entra em percentual/conformidade.
    return CAMPOS_MUDA.concat(['viaveis']).some(function (c) {
      return muda[c] !== null && muda[c] !== undefined && String(muda[c]).trim() !== '';
    });
  }
  function podeAdicionarMuda(inspecao) {
    var lista = (inspecao && inspecao.mudaAmostras) || [];
    return lista.length < MAX_AMOSTRAS_MUDA;
  }
  // Percentuais automaticos de uma amostra de muda (null = sem dado, nao classificar).
  function percentuaisMuda(amostra) {
    var a = amostra || {};
    return {
      brocadasPct: pct(a.brocadas, a.totalGemas),
      intumescidasPct: pct(a.intumescidas, a.totalGemas)
    };
  }
  // Migracao compativel: formato antigo guardava a muda dentro de amostras[].muda
  // (uma por amostra geral). Copia as preenchidas para mudaAmostras sem apagar o
  // formato antigo. Se ja existe mudaAmostras (array), nao mexe. Retorna true se migrou.
  function migrarMuda(inspecao) {
    if (!inspecao || Array.isArray(inspecao.mudaAmostras)) return false;
    var antigas = (inspecao.amostras || []).filter(function (a) { return a && temDadosMuda(a.muda); });
    if (antigas.length) {
      inspecao.mudaAmostras = antigas.map(function (a, idx) {
        var nova = amostraMudaVazia(a.codigo || ('M' + String(idx + 1).padStart(2, '0')),
          (a.id ? String(a.id) + '-muda' : 'muda-migrada-' + (idx + 1)));
        CAMPOS_MUDA.forEach(function (c) {
          if (a.muda[c] !== null && a.muda[c] !== undefined) nova[c] = a.muda[c];
        });
        // Preserva o valor antigo de gemas viaveis no armazenamento,
        // sem exibir nem usar (campo removido do Modulo 02).
        if (a.muda.viaveis !== null && a.muda.viaveis !== undefined) nova.viaveis = a.muda.viaveis;
        return nova;
      });
    } else {
      inspecao.mudaAmostras = [amostraMudaVazia('M01', 'muda-1')];
    }
    return true;
  }

  // Modulos tecnicos 02 a 05: cada um com lista propria de ate 50 amostras
  // por inspecao (mesmo criterio do Modulo 2 - Muda), salvando ao preencher.
  var MAX_AMOSTRAS_POR_MODULO = 50;
  var MODULOS_AMOSTRAS = {
    muda: { lista: 'mudaAmostras', prefixo: 'M', campos: CAMPOS_MUDA },
    // Sem 'projeto': campo "Projeto de sulcação" removido do Modulo 03 a
    // pedido. Sulcacao (profundidade), cobricao e paralelismo sao campos
    // individuais de cada amostra. Valores antigos ja salvos ('projeto' /
    // 'projetoSulcacao') nao sao apagados nem exibidos/usados (ver migracao).
    sulcacao: { lista: 'sulcacaoAmostras', prefixo: 'S',
      campos: ['profundidade', 'cobricao', 'paralelismo', 'observacoes'] },
    tolete: { lista: 'toleteAmostras', prefixo: 'T',
      campos: ['comprimento', 'numGemas', 'totalAvaliado', 'viaveis', 'danosArranquio',
        'danosRachadura', 'danosBroca', 'intumescidas', 'observacoes'] },
    distribuicao: { lista: 'distribuicaoAmostras', prefixo: 'D',
      campos: ['totalGemasMetro', 'viaveisMetro', 'inviaveisMetro', 'pesoKgMetro', 'tonHa', 'observacoes'] }
  };
  function amostraModuloVazia(modulo, codigo, id) {
    var cfg = MODULOS_AMOSTRAS[modulo];
    var a = { id: id || '', codigo: codigo || '' };
    (cfg ? cfg.campos : []).forEach(function (c) { a[c] = ''; });
    return a;
  }
  function temDadosModulo(modulo, dados) {
    var cfg = MODULOS_AMOSTRAS[modulo];
    if (!cfg || !dados) return false;
    // 'projeto'/'projetoSulcacao' legados contam so para nao perder amostra
    // antiga na migracao; nao sao exibidos nem entram em conformidade.
    var campos = modulo === 'sulcacao'
      ? cfg.campos.concat(['projeto', 'projetoSulcacao']) : cfg.campos;
    return campos.some(function (c) {
      return dados[c] !== null && dados[c] !== undefined && String(dados[c]).trim() !== '';
    });
  }
  function listaModulo(inspecao, modulo) {
    var cfg = MODULOS_AMOSTRAS[modulo];
    return (inspecao && cfg && Array.isArray(inspecao[cfg.lista])) ? inspecao[cfg.lista] : null;
  }
  function podeAdicionarAmostra(inspecao, modulo) {
    var lista = listaModulo(inspecao, modulo);
    return (lista ? lista.length : 0) < MAX_AMOSTRAS_POR_MODULO;
  }
  // Percentuais automaticos de uma amostra de tolete (denominador configuravel).
  function percentuaisTolete(amostra, config) {
    var a = amostra || {};
    var den = denominadorTolete({ tolete: a }, config);
    return {
      viaveisPct: pct(a.viaveis, den),
      arranquioPct: pct(a.danosArranquio, den),
      rachaduraPct: pct(a.danosRachadura, den),
      brocaPct: pct(a.danosBroca, den),
      intumescidasPct: pct(a.intumescidas, den)
    };
  }
  // Migracao compativel dos modulos 03 a 05: formato antigo guardava cada
  // secao dentro de amostras[].sulcacao/tolete/distribuicao. Copia as
  // preenchidas para a lista propria do modulo, SEM apagar o formato antigo
  // e sem duplicar (se a lista ja existe, nao mexe). Inclui a muda.
  function migrarModulos(inspecao) {
    if (!inspecao) return false;
    var migrou = migrarMuda(inspecao);
    ['sulcacao', 'tolete', 'distribuicao'].forEach(function (modulo) {
      var cfg = MODULOS_AMOSTRAS[modulo];
      if (Array.isArray(inspecao[cfg.lista])) return;
      migrou = true;
      var antigas = (inspecao.amostras || []).filter(function (a) {
        return a && temDadosModulo(modulo, a[modulo]);
      });
      if (antigas.length) {
        inspecao[cfg.lista] = antigas.map(function (a, idx) {
          var nova = amostraModuloVazia(modulo,
            a.codigo || (cfg.prefixo + String(idx + 1).padStart(2, '0')),
            (a.id ? String(a.id) + '-' + modulo : modulo + '-migrada-' + (idx + 1)));
          cfg.campos.forEach(function (c) {
            if (a[modulo][c] !== null && a[modulo][c] !== undefined) nova[c] = a[modulo][c];
          });
          if (modulo === 'sulcacao') {
            // Preserva o valor antigo de "Projeto de sulcação" no
            // armazenamento, sem exibir nem usar (campo removido).
            ['projeto', 'projetoSulcacao'].forEach(function (c) {
              if (a[modulo][c] !== null && a[modulo][c] !== undefined) nova[c] = a[modulo][c];
            });
          }
          return nova;
        });
      } else {
        inspecao[cfg.lista] = [amostraModuloVazia(modulo, cfg.prefixo + '01', modulo + '-1')];
      }
    });
    return migrou;
  }
  // Amostras de um modulo no formato que os indicadores esperam ({modulo: dados}).
  // Lista propria quando existe; senao, formato antigo (amostras gerais).
  function amostrasDoModulo(inspecao, modulo) {
    var lista = listaModulo(inspecao, modulo);
    if (lista) return lista.map(function (a) { var o = {}; o[modulo] = a || {}; return o; });
    return (inspecao && inspecao.amostras) || [];
  }

  // Modulo 03: coleta sequencial por indicador, nesta ordem: primeiro as
  // 50 amostras de Profundidade da sulcacao, depois as 50 de Cobricao e
  // depois as 50 de Paralelismo. O valor da posicao N entra no indicador
  // da etapa na amostra S(N+1) correspondente, sem apagar os outros
  // indicadores ja preenchidos dela. Campo vazio nao avanca como
  // preenchido; pular e explicito e nao conta como preenchido.
  var ETAPAS_SULCACAO = [
    { campo: 'profundidade', rotulo: 'Profundidade da sulcação', curto: 'Profundidade',
      unidade: 'cm', padrao: '15 a 25 cm' },
    { campo: 'cobricao', rotulo: 'Cobrição (camada de solo sobre a cana)', curto: 'Cobrição',
      unidade: 'cm', padrao: '5 a 12 cm' },
    { campo: 'paralelismo', rotulo: 'Paralelismo', curto: 'Paralelismo',
      unidade: 'm', padrao: '1,50 a 1,70 m' }
  ];
  function codigoSulcacao(posicao) { return 'S' + String(posicao + 1).padStart(2, '0'); }
  // Preenchidos por etapa (valor numerico presente), entre as 50 amostras.
  function contagemEtapasSulcacao(inspecao) {
    var lista = listaModulo(inspecao, 'sulcacao') || [];
    return ETAPAS_SULCACAO.map(function (etapa, idx) {
      var preenchidos = 0;
      for (var n = 0; n < MAX_AMOSTRAS_POR_MODULO; n++) {
        if (lista[n] && num(lista[n][etapa.campo]) !== null) preenchidos++;
      }
      return { etapa: idx, campo: etapa.campo, rotulo: etapa.rotulo, curto: etapa.curto,
        unidade: etapa.unidade, padrao: etapa.padrao,
        preenchidos: preenchidos, total: MAX_AMOSTRAS_POR_MODULO };
    });
  }
  function primeiraPosicaoVaziaSulcacao(inspecao, etapaIdx) {
    var lista = listaModulo(inspecao, 'sulcacao') || [];
    var campo = ETAPAS_SULCACAO[etapaIdx].campo;
    for (var n = 0; n < MAX_AMOSTRAS_POR_MODULO; n++) {
      if (!lista[n] || num(lista[n][campo]) === null) return n;
    }
    return 0; // etapa completa: volta a S01 para revisar/corrigir
  }
  // Estado da coleta {etapa, posicao, concluida}, guardado na inspecao.
  // Sem estado salvo, deriva dos dados: primeira etapa incompleta, na
  // primeira posicao vazia dela (tudo preenchido = concluida).
  function estadoColetaSulcacao(inspecao) {
    if (!inspecao) return { etapa: 0, posicao: 0, concluida: false };
    var salvo = inspecao.sulcacaoColeta;
    if (salvo && typeof salvo === 'object' && isFinite(salvo.etapa) && isFinite(salvo.posicao)) {
      inspecao.sulcacaoColeta = {
        etapa: Math.min(ETAPAS_SULCACAO.length - 1, Math.max(0, Math.floor(salvo.etapa))),
        posicao: Math.min(MAX_AMOSTRAS_POR_MODULO - 1, Math.max(0, Math.floor(salvo.posicao))),
        concluida: !!salvo.concluida
      };
      return inspecao.sulcacaoColeta;
    }
    var contagem = contagemEtapasSulcacao(inspecao);
    var etapa = contagem.findIndex(function (c) { return c.preenchidos < c.total; });
    inspecao.sulcacaoColeta = etapa === -1
      ? { etapa: ETAPAS_SULCACAO.length - 1, posicao: MAX_AMOSTRAS_POR_MODULO - 1, concluida: true }
      : { etapa: etapa, posicao: primeiraPosicaoVaziaSulcacao(inspecao, etapa), concluida: false };
    return inspecao.sulcacaoColeta;
  }
  // Garante a amostra da posicao (cria as intermediarias em branco com
  // codigo S01..S50, sem tocar nas existentes nem nos outros indicadores).
  function garantirAmostraSulcacao(inspecao, posicao, gerarId) {
    if (!Array.isArray(inspecao.sulcacaoAmostras)) inspecao.sulcacaoAmostras = [];
    var lista = inspecao.sulcacaoAmostras;
    while (lista.length <= posicao && lista.length < MAX_AMOSTRAS_POR_MODULO) {
      var n = lista.length;
      var codigo = codigoSulcacao(n);
      if (lista.some(function (a) { return String(a.codigo || '').toUpperCase() === codigo; })) {
        codigo = codigo + ' (sequencial)';
      }
      lista.push(amostraModuloVazia('sulcacao', codigo,
        gerarId ? gerarId() : 'sulcacao-seq-' + (n + 1)));
    }
    return lista[posicao] || null;
  }
  function amostraAtualColetaSulcacao(inspecao) {
    var estado = estadoColetaSulcacao(inspecao);
    var lista = listaModulo(inspecao, 'sulcacao') || [];
    return lista[estado.posicao] || null;
  }
  // Volta/avanca para uma etapa (corrigir): comeca na primeira posicao
  // vazia dela, ou em S01 se ja estiver completa. Nao apaga nada.
  function definirEtapaSulcacao(inspecao, etapaIdx) {
    var estado = estadoColetaSulcacao(inspecao);
    estado.etapa = Math.min(ETAPAS_SULCACAO.length - 1, Math.max(0, Math.floor(etapaIdx) || 0));
    estado.posicao = primeiraPosicaoVaziaSulcacao(inspecao, estado.etapa);
    estado.concluida = false;
    return estado;
  }
  function avancarColetaSulcacao(inspecao) {
    var estado = estadoColetaSulcacao(inspecao);
    var resultado = { etapaAnterior: estado.etapa, posicaoAnterior: estado.posicao,
      avancouEtapa: false, concluida: false };
    if (estado.posicao < MAX_AMOSTRAS_POR_MODULO - 1) {
      estado.posicao++;
    } else if (estado.etapa < ETAPAS_SULCACAO.length - 1) {
      estado.etapa++; estado.posicao = 0; resultado.avancouEtapa = true;
    } else {
      estado.concluida = true; resultado.concluida = true;
    }
    resultado.estado = estado;
    return resultado;
  }
  // Registra o valor da etapa/posicao atual e avanca uma posicao (na
  // posicao 50, avanca para a proxima etapa; no fim do paralelismo,
  // conclui). Valor vazio/invalido nao registra nem avanca.
  function registrarValorSequencialSulcacao(inspecao, valor, gerarId) {
    var estado = estadoColetaSulcacao(inspecao);
    if (estado.concluida) return { ok: false, motivo: 'concluida', estado: estado };
    if (num(valor) === null) return { ok: false, motivo: 'vazio', estado: estado };
    var etapa = ETAPAS_SULCACAO[estado.etapa];
    var amostra = garantirAmostraSulcacao(inspecao, estado.posicao, gerarId);
    amostra[etapa.campo] = String(valor).trim();
    var avanco = avancarColetaSulcacao(inspecao);
    return { ok: true, campo: etapa.campo, codigo: amostra.codigo,
      etapaAnterior: avanco.etapaAnterior, posicaoAnterior: avanco.posicaoAnterior,
      avancouEtapa: avanco.avancouEtapa, concluida: avanco.concluida, estado: estado };
  }
  // Pular explicitamente: avanca sem preencher e sem contar como
  // preenchido (o valor que ja existia na posicao, se houver, fica).
  function pularSequencialSulcacao(inspecao) {
    var estado = estadoColetaSulcacao(inspecao);
    if (estado.concluida) return { ok: false, motivo: 'concluida', estado: estado };
    var avanco = avancarColetaSulcacao(inspecao);
    return { ok: true, pulou: true, etapaAnterior: avanco.etapaAnterior,
      posicaoAnterior: avanco.posicaoAnterior, avancouEtapa: avanco.avancouEtapa,
      concluida: avanco.concluida, estado: estado };
  }
  // Voltar uma posicao (corrigir o valor anterior), sem apagar nada.
  function voltarSequencialSulcacao(inspecao) {
    var estado = estadoColetaSulcacao(inspecao);
    estado.concluida = false;
    if (estado.posicao > 0) estado.posicao--;
    else if (estado.etapa > 0) { estado.etapa--; estado.posicao = MAX_AMOSTRAS_POR_MODULO - 1; }
    return estado;
  }

  var MODULOS = {
    muda: 'Procedência e Qualidade da Muda (TCPM)',
    sulcacao: 'Qualidade da Sulcação e Cobrição (TCPL)',
    tolete: 'Qualidade do Tolete (TCPL)',
    distribuicao: 'Distribuição do Tolete (TCPL)'
  };

  // Indicadores com padroes do prompt oficial. min/max null = sem limite naquele lado.
  var INDICADORES = [
    { id: 'muda.diametro', modulo: 'muda', nome: 'Diâmetro dos colmos', unidade: 'mm', min: 16, max: 32,
      valor: function (a) { return num(a.muda && a.muda.diametro); } },
    { id: 'muda.brocadasPct', modulo: 'muda', nome: 'Gemas brocadas', unidade: '%', min: null, max: 10,
      valor: function (a) { return pct(a.muda && a.muda.brocadas, a.muda && a.muda.totalGemas); } },
    { id: 'muda.intumescidasPct', modulo: 'muda', nome: 'Gemas intumescidas', unidade: '%', min: null, max: 10,
      valor: function (a) { return pct(a.muda && a.muda.intumescidas, a.muda && a.muda.totalGemas); } },

    { id: 'sulcacao.profundidade', modulo: 'sulcacao', nome: 'Profundidade da sulcação', unidade: 'cm', min: 15, max: 25,
      valor: function (a) { return num(a.sulcacao && a.sulcacao.profundidade); } },
    { id: 'sulcacao.cobricao', modulo: 'sulcacao', nome: 'Camada de solo sobre a cana (cobrição)', unidade: 'cm', min: 5, max: 12,
      valor: function (a) { return num(a.sulcacao && a.sulcacao.cobricao); } },
    { id: 'sulcacao.paralelismo', modulo: 'sulcacao', nome: 'Paralelismo', unidade: 'm', min: 1.50, max: 1.70,
      valor: function (a) { return num(a.sulcacao && a.sulcacao.paralelismo); } },

    { id: 'tolete.comprimento', modulo: 'tolete', nome: 'Comprimento do tolete', unidade: 'cm', min: 30, max: 45,
      valor: function (a) { return num(a.tolete && a.tolete.comprimento); } },
    { id: 'tolete.numGemas', modulo: 'tolete', nome: 'Número de gemas', unidade: 'gemas', min: 2, max: 4,
      valor: function (a) { return num(a.tolete && a.tolete.numGemas); } },
    { id: 'tolete.viaveisPct', modulo: 'tolete', nome: 'Gemas viáveis', unidade: '%', min: 80, max: null,
      valor: function (a, c) { return pct(a.tolete && a.tolete.viaveis, denominadorTolete(a, c)); } },
    { id: 'tolete.arranquioPct', modulo: 'tolete', nome: 'Danos por arranquio', unidade: '%', min: null, max: 5,
      valor: function (a, c) { return pct(a.tolete && a.tolete.danosArranquio, denominadorTolete(a, c)); } },
    { id: 'tolete.rachaduraPct', modulo: 'tolete', nome: 'Danos por rachadura', unidade: '%', min: null, max: 5,
      valor: function (a, c) { return pct(a.tolete && a.tolete.danosRachadura, denominadorTolete(a, c)); } },
    { id: 'tolete.brocaPct', modulo: 'tolete', nome: 'Danos por broca', unidade: '%', min: null, max: 5,
      valor: function (a, c) { return pct(a.tolete && a.tolete.danosBroca, denominadorTolete(a, c)); } },
    { id: 'tolete.intumescidasPct', modulo: 'tolete', nome: 'Gemas intumescidas', unidade: '%', min: null, max: 5,
      valor: function (a, c) { return pct(a.tolete && a.tolete.intumescidas, denominadorTolete(a, c)); } },

    { id: 'distribuicao.viaveisMetro', modulo: 'distribuicao', nome: 'Gemas viáveis por metro linear', unidade: 'gemas/m', min: 10, max: 30,
      valor: function (a) { return num(a.distribuicao && a.distribuicao.viaveisMetro); } },
    { id: 'distribuicao.pesoKgMetro', modulo: 'distribuicao', nome: 'Cana plantada por metro linear (unidade pendente de validação)', unidade: 'kg/m/L', min: 1.2, max: 3.0,
      valor: function (a) { return num(a.distribuicao && a.distribuicao.pesoKgMetro); } },
    { id: 'distribuicao.tonHa', modulo: 'distribuicao', nome: 'Cana plantada', unidade: 't/ha', min: 10, max: 25,
      valor: function (a) { return num(a.distribuicao && a.distribuicao.tonHa); } }
  ];

  function estatisticasIndicador(indicador, amostras, config) {
    var valores = [], dentro = 0, abaixo = 0, acima = 0;
    (amostras || []).forEach(function (a) {
      var v = indicador.valor(a || {}, config);
      if (v === null || v === undefined || !isFinite(v)) return;
      valores.push(v);
      var s = statusValor(v, indicador.min, indicador.max);
      if (s === 'dentro') dentro++; else if (s === 'abaixo') abaixo++; else if (s === 'acima') acima++;
    });
    var n = valores.length;
    return {
      id: indicador.id, modulo: indicador.modulo, nome: indicador.nome, unidade: indicador.unidade,
      min: indicador.min, max: indicador.max, n: n,
      media: n ? valores.reduce(function (s, v) { return s + v; }, 0) / n : null,
      menor: n ? Math.min.apply(null, valores) : null,
      maior: n ? Math.max.apply(null, valores) : null,
      dentro: dentro, abaixo: abaixo, acima: acima,
      conformidade: n ? (dentro / n) * 100 : null
    };
  }

  function mediaDe(lista) {
    var v = lista.filter(function (x) { return x !== null && x !== undefined && isFinite(x); });
    return v.length ? v.reduce(function (s, x) { return s + x; }, 0) / v.length : null;
  }

  // Resumo de um modulo tecnico considerando TODAS as suas amostras
  // preenchidas (ate 50). Sem dados = conformidade null, sem classificacao.
  function resumoModulo(inspecao, modulo, config) {
    var lista = amostrasDoModulo(inspecao, modulo);
    var porIndicador = INDICADORES.filter(function (i) { return i.modulo === modulo; })
      .map(function (ind) { return estatisticasIndicador(ind, lista, config); });
    var conf = mediaDe(porIndicador.map(function (i) { return i.conformidade; }));
    return { modulo: modulo, porIndicador: porIndicador, conformidade: conf,
      classificacao: classificar(conf), total: lista.length,
      maximo: MAX_AMOSTRAS_POR_MODULO,
      naoConformidades: porIndicador.reduce(function (s, i) { return s + i.abaixo + i.acima; }, 0) };
  }
  function resumoMuda(inspecao) { return resumoModulo(inspecao, 'muda', null); }

  function resumoInspecao(inspecao, config) {
    // Cada modulo le a SUA lista (ate 50 amostras); formato antigo sem listas
    // proprias cai para as amostras gerais. Sem contagem duplicada: a
    // conformidade geral e a media dos indicadores, nao das amostras.
    var porModuloAmostras = {};
    Object.keys(MODULOS).forEach(function (m) { porModuloAmostras[m] = amostrasDoModulo(inspecao, m); });
    var porIndicador = INDICADORES.map(function (ind) {
      return estatisticasIndicador(ind, porModuloAmostras[ind.modulo], config);
    });
    var porModulo = {}, totalPorModulo = {};
    Object.keys(MODULOS).forEach(function (m) {
      var confs = porIndicador.filter(function (i) { return i.modulo === m; }).map(function (i) { return i.conformidade; });
      var conf = mediaDe(confs);
      totalPorModulo[m] = porModuloAmostras[m].length;
      porModulo[m] = { nome: MODULOS[m], conformidade: conf, classificacao: classificar(conf),
        total: totalPorModulo[m], maximo: MAX_AMOSTRAS_POR_MODULO,
        naoConformidades: porIndicador.filter(function (i) { return i.modulo === m; })
          .reduce(function (s, i) { return s + i.abaixo + i.acima; }, 0) };
    });
    var geral = mediaDe(porIndicador.map(function (i) { return i.conformidade; }));
    var temListas = Object.keys(MODULOS).some(function (m) { return listaModulo(inspecao, m); });
    return {
      porIndicador: porIndicador, porModulo: porModulo,
      conformidadeGeral: geral, classificacaoGeral: classificar(geral),
      totalPorModulo: totalPorModulo,
      totalAmostras: temListas
        ? Object.keys(totalPorModulo).reduce(function (s, m) { return s + totalPorModulo[m]; }, 0)
        : ((inspecao && inspecao.amostras) || []).length,
      totalMudaAmostras: totalPorModulo.muda,
      totalSulcacaoAmostras: totalPorModulo.sulcacao,
      totalToleteAmostras: totalPorModulo.tolete,
      totalDistribuicaoAmostras: totalPorModulo.distribuicao,
      naoConformidades: porIndicador.reduce(function (s, i) { return s + i.abaixo + i.acima; }, 0)
    };
  }

  function padraoTexto(ind) {
    var f = function (v) { return String(v).replace('.', ','); };
    if (ind.min !== null && ind.max !== null) return f(ind.min) + ' a ' + f(ind.max) + ' ' + ind.unidade;
    if (ind.min !== null) return 'mín. ' + f(ind.min) + ' ' + ind.unidade;
    if (ind.max !== null) return 'máx. ' + f(ind.max) + ' ' + ind.unidade;
    return '—';
  }

  return { num: num, pct: pct, statusValor: statusValor, classificar: classificar,
    denominadorTolete: denominadorTolete, MODULOS: MODULOS, INDICADORES: INDICADORES,
    MAX_AMOSTRAS_MUDA: MAX_AMOSTRAS_MUDA, CAMPOS_MUDA: CAMPOS_MUDA,
    amostraMudaVazia: amostraMudaVazia, temDadosMuda: temDadosMuda,
    podeAdicionarMuda: podeAdicionarMuda, percentuaisMuda: percentuaisMuda,
    migrarMuda: migrarMuda, resumoMuda: resumoMuda,
    MAX_AMOSTRAS_POR_MODULO: MAX_AMOSTRAS_POR_MODULO, MODULOS_AMOSTRAS: MODULOS_AMOSTRAS,
    amostraModuloVazia: amostraModuloVazia, temDadosModulo: temDadosModulo,
    listaModulo: listaModulo, podeAdicionarAmostra: podeAdicionarAmostra,
    percentuaisTolete: percentuaisTolete, migrarModulos: migrarModulos,
    amostrasDoModulo: amostrasDoModulo, resumoModulo: resumoModulo,
    ETAPAS_SULCACAO: ETAPAS_SULCACAO, codigoSulcacao: codigoSulcacao,
    contagemEtapasSulcacao: contagemEtapasSulcacao,
    estadoColetaSulcacao: estadoColetaSulcacao,
    garantirAmostraSulcacao: garantirAmostraSulcacao,
    amostraAtualColetaSulcacao: amostraAtualColetaSulcacao,
    definirEtapaSulcacao: definirEtapaSulcacao,
    registrarValorSequencialSulcacao: registrarValorSequencialSulcacao,
    pularSequencialSulcacao: pularSequencialSulcacao,
    voltarSequencialSulcacao: voltarSequencialSulcacao,
    estatisticasIndicador: estatisticasIndicador, resumoInspecao: resumoInspecao, padraoTexto: padraoTexto };
});
