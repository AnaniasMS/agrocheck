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

  // Setor/Lote (pedido 30/12/2026: "Mostre desta forma Setor/Lote"):
  // exibicao/edicao combinadas em um campo so ("Floresta / Lote 12"),
  // mas o armazenamento continua separado (identificacao.setor e
  // identificacao.lote), para dados antigos aparecerem e nada ser apagado.
  function setorLoteTexto(id) {
    var setor = String((id && id.setor) || '').trim();
    var lote = String((id && id.lote) || '').trim();
    var loteTxt = lote ? (/^lote\b/i.test(lote) ? lote : 'Lote ' + lote) : '';
    if (setor && loteTxt) return setor + ' / ' + loteTxt;
    if (setor) return setor;
    if (loteTxt) return '\u2014 / ' + loteTxt;
    return '';
  }
  function parseSetorLote(texto) {
    var t = String(texto || '').trim();
    if (!t) return { setor: '', lote: '' };
    var i = t.indexOf('/');
    if (i >= 0) {
      var setor = t.slice(0, i).trim();
      var lote = t.slice(i + 1).trim().replace(/^lote\s+/i, '').trim();
      if (setor === '\u2014' || setor === '-') setor = '';
      if (lote === '\u2014' || lote === '-') lote = '';
      return { setor: setor, lote: lote };
    }
    var m = t.match(/^lote\s+(.+)$/i);
    if (m) return { setor: '', lote: m[1].trim() };
    return { setor: t, lote: '' };
  }

  // Denominador dos percentuais do tolete: configuravel pelo administrador.
  // 'totalAvaliado' = campo explicito de cada amostra; 'numGemas' = gemas
  // do tolete. Correcao 2026-12-29 (relato: danos editados nao apareciam):
  // a coleta sequencial nao pede o Total avaliado, entao no modo
  // 'totalAvaliado' sem esse campo preenchido o denominador caia em null e
  // arranquio/rachadura/broca/intumescidas (e viaveis %) sumiam da tabela,
  // do resultado, do resumo e do relatorio, mesmo editados e salvos.
  // Agora, sem Total avaliado valido, usa o Numero de gemas da propria
  // amostra (mesma base da subtracao das gemas viaveis); com Total
  // avaliado preenchido, ele continua mandando no modo 'totalAvaliado'.
  function denominadorTolete(amostra, config) {
    var t = (amostra && amostra.tolete) || {};
    var modo = (config && config.denominadorTolete) || 'totalAvaliado';
    if (modo === 'numGemas') return num(t.numGemas);
    var total = num(t.totalAvaliado);
    return (total !== null && total > 0) ? total : num(t.numGemas);
  }

  // Modulo 02 (Muda/TCPM): lista propria de amostras, ate 50 por inspecao.
  var MAX_AMOSTRAS_MUDA = 50;
  // Sem 'viaveis': campo "Gemas viaveis" removido do Modulo 02 a pedido.
  // Valores antigos ja salvos nao sao apagados nem exibidos/usados (ver migracao).
  // 'observacoes' segue nos campos dos modulos so para preservar valores
  // antigos ja salvos no armazenamento/migracao: o campo Observacoes foi
  // excluido de todas as telas (identificacao e amostras) e do relatorio
  // a pedido em 30/12/2026, sem apagar o que ja estava guardado.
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
  // Gemas viaveis da muda: NAO e campo editavel (removido a pedido e nao
  // volta). No modelo oficial FSG-AUDI-0004 ele e item de inspecao
  // (>= 80%), entao e calculado automaticamente = Total de gemas -
  // Gemas brocadas - Gemas intumescidas, nunca abaixo de zero. Sem o
  // total de gemas (base), retorna null (sem inventar); brocada/
  // intumescida vazia conta como 0 no calculo quando a base existe.
  // Valor antigo ja salvo em 'viaveis' nao e apagado do armazenamento,
  // mas o exibido/usado e este calculado quando ha base.
  function gemasViaveisMuda(amostra) {
    var a = amostra || {};
    var base = num(a.totalGemas);
    if (base === null) return null;
    return Math.max(0, base - (num(a.brocadas) || 0) - (num(a.intumescidas) || 0));
  }
  // Percentuais automaticos de uma amostra de muda (null = sem dado, nao classificar).
  function percentuaisMuda(amostra) {
    var a = amostra || {};
    return {
      viaveis: gemasViaveisMuda(a),
      viaveisPct: pct(gemasViaveisMuda(a), a.totalGemas),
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
    // 'viaveis' segue nos campos so para preservar valor antigo ja salvo
    // no armazenamento/migracao: nao e editavel nem etapa sequencial; o
    // exibido/usado e o calculado (gemasViaveisTolete) quando ha base.
    tolete: { lista: 'toleteAmostras', prefixo: 'T',
      campos: ['comprimento', 'numGemas', 'totalAvaliado', 'viaveis', 'danosArranquio',
        'danosRachadura', 'danosBroca', 'intumescidas', 'observacoes'] },
    // 'totalGemasMetro' e 'tonHa' seguem nos campos so para preservar
    // valores antigos ja salvos no armazenamento/migracao: nao sao
    // editaveis nem etapas sequenciais; o exibido/usado e o calculado
    // (totalGemasDistribuicao / canaTonHaDistribuicao) quando ha base.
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
  // Gemas viaveis do tolete: NAO e campo editavel. Calculado
  // automaticamente = Numero de gemas - Danos por arranquio - Danos por
  // rachadura - Danos por broca - Gemas intumescidas, nunca abaixo de
  // zero. Sem o numero de gemas (base), retorna null (sem inventar);
  // dano vazio conta como 0 no calculo quando a base existe. Valor
  // antigo ja salvo em 'viaveis' nao e apagado do armazenamento, mas o
  // exibido/usado e este calculado quando ha base.
  function gemasViaveisTolete(amostra) {
    var a = amostra || {};
    var base = num(a.numGemas);
    if (base === null) return null;
    var danos = ['danosArranquio', 'danosRachadura', 'danosBroca', 'intumescidas']
      .reduce(function (soma, campo) { return soma + (num(a[campo]) || 0); }, 0);
    return Math.max(0, base - danos);
  }
  // Total de gemas por metro da distribuicao: NAO e campo editavel.
  // Calculado automaticamente = Gemas viaveis + Gemas inviaveis. Sem
  // nenhum dos dois, retorna null (em branco, sem inventar); com so um,
  // o outro conta como 0 na soma. Valor antigo ja salvo em
  // 'totalGemasMetro' nao e apagado do armazenamento, mas o exibido/usado
  // e este calculado quando ha viaveis e/ou inviaveis.
  function totalGemasDistribuicao(amostra) {
    var a = amostra || {};
    var viaveis = num(a.viaveisMetro), inviaveis = num(a.inviaveisMetro);
    if (viaveis === null && inviaveis === null) return null;
    return (viaveis || 0) + (inviaveis || 0);
  }
  // Cana plantada (t/ha) da distribuicao: NAO e campo editavel. Calculado
  // automaticamente = Peso da cana (kg/m/L) x 8.000 / 1.000 (ou seja, x 8;
  // ex.: peso 2,0 kg/m/L -> 16,0 t/ha). Sem peso, retorna null (em
  // branco, sem inventar). Valor antigo ja salvo em 'tonHa' nao e apagado
  // do armazenamento, mas o exibido/usado (inclusive conformidade
  // 10-25 t/ha) e este calculado quando ha peso.
  function canaTonHaDistribuicao(amostra) {
    var peso = num((amostra || {}).pesoKgMetro);
    if (peso === null) return null;
    return peso * 8000 / 1000;
  }
  // Percentuais automaticos de uma amostra de tolete (denominador configuravel).
  function percentuaisTolete(amostra, config) {
    var a = amostra || {};
    var den = denominadorTolete({ tolete: a }, config);
    return {
      viaveis: gemasViaveisTolete(a),
      viaveisPct: pct(gemasViaveisTolete(a), den),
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

  // Coleta sequencial por indicador (todos os modulos tecnicos 02 a 05,
  // mesmo criterio): primeiro as 50 amostras do primeiro indicador, ao
  // terminar volta para iniciar o proximo indicador (50), e assim
  // sucessivamente, na ordem natural dos campos de cada modulo. O valor da
  // posicao N entra no indicador da etapa na amostra correspondente
  // (M01..M50, S01..S50, T01..T50, D01..D50), sem apagar os outros
  // indicadores ja preenchidos dela. Campo vazio nao avanca como
  // preenchido; pular e explicito e nao conta como preenchido.
  // Na Muda, "Gemas viaveis" continua fora (campo removido a pedido).
  // No Tolete, o "Total avaliado" nao e etapa: continua editavel
  // individualmente e o denominador dos % segue configuravel, sem presumir.
  // "Gemas viaveis" tambem nao e etapa editavel: e calculado
  // automaticamente (ver gemasViaveisTolete) conforme os danos sao
  // editados, e aparece calculado na coleta sequencial.
  // Na Distribuicao, "Total de gemas por metro" e "Cana plantada (t/ha)"
  // tambem nao sao etapas editaveis: sao calculados automaticamente (ver
  // totalGemasDistribuicao, viaveis + inviaveis; e canaTonHaDistribuicao,
  // Peso (kg/m/L) x 8.000 / 1.000) e aparecem calculados na coleta
  // sequencial.
  var ETAPAS_POR_MODULO = {
    muda: [
      { campo: 'altura', rotulo: 'Altura', curto: 'Altura',
        unidade: 'cm', padrao: 'sem padrão definido no formulário' },
      { campo: 'diametro', rotulo: 'Diâmetro dos colmos', curto: 'Diâmetro',
        unidade: 'mm', padrao: '16 a 32 mm' },
      { campo: 'totalGemas', rotulo: 'Total de gemas avaliadas', curto: 'Total de gemas',
        unidade: 'gemas', padrao: 'sem padrão definido no formulário' },
      { campo: 'brocadas', rotulo: 'Gemas brocadas', curto: 'Gemas brocadas',
        unidade: 'gemas', padrao: 'máx. 10% do total de gemas' },
      { campo: 'intumescidas', rotulo: 'Gemas intumescidas', curto: 'Gemas intumescidas',
        unidade: 'gemas', padrao: 'máx. 10% do total de gemas' }
    ],
    sulcacao: [
      { campo: 'profundidade', rotulo: 'Profundidade da sulcação', curto: 'Profundidade',
        unidade: 'cm', padrao: '15 a 25 cm' },
      { campo: 'cobricao', rotulo: 'Cobrição (camada de solo sobre a cana)', curto: 'Cobrição',
        unidade: 'cm', padrao: '5 a 12 cm' },
      { campo: 'paralelismo', rotulo: 'Paralelismo', curto: 'Paralelismo',
        unidade: 'm', padrao: '1,50 a 1,70 m' }
    ],
    tolete: [
      { campo: 'comprimento', rotulo: 'Comprimento do tolete', curto: 'Comprimento',
        unidade: 'cm', padrao: '30 a 45 cm' },
      { campo: 'numGemas', rotulo: 'Número de gemas', curto: 'Número de gemas',
        unidade: 'gemas', padrao: '2 a 4 gemas' },
      { campo: 'danosArranquio', rotulo: 'Danos por arranquio', curto: 'Danos por arranquio',
        unidade: 'quantidade', padrao: 'máx. 5% (denominador configurável)' },
      { campo: 'danosRachadura', rotulo: 'Danos por rachadura', curto: 'Danos por rachadura',
        unidade: 'quantidade', padrao: 'máx. 5% (denominador configurável)' },
      { campo: 'danosBroca', rotulo: 'Danos por broca', curto: 'Danos por broca',
        unidade: 'quantidade', padrao: 'máx. 5% (denominador configurável)' },
      { campo: 'intumescidas', rotulo: 'Gemas intumescidas', curto: 'Gemas intumescidas',
        unidade: 'quantidade', padrao: 'máx. 5% (denominador configurável)' }
    ],
    distribuicao: [
      { campo: 'viaveisMetro', rotulo: 'Gemas viáveis por metro linear', curto: 'Gemas viáveis',
        unidade: 'gemas/m', padrao: '10 a 30 gemas/m' },
      { campo: 'inviaveisMetro', rotulo: 'Gemas inviáveis por metro', curto: 'Gemas inviáveis',
        unidade: 'gemas/m', padrao: 'sem padrão definido no formulário' },
      { campo: 'pesoKgMetro', rotulo: 'Peso da cana por metro linear', curto: 'Peso da cana',
        unidade: 'kg/m/L', padrao: '1,2 a 3,0 kg/m/L (unidade pendente de validação)' }
    ]
  };
  var ETAPAS_SULCACAO = ETAPAS_POR_MODULO.sulcacao;
  function etapasModulo(modulo) { return ETAPAS_POR_MODULO[modulo] || []; }
  function codigoAmostraModulo(modulo, posicao) {
    var cfg = MODULOS_AMOSTRAS[modulo];
    return (cfg ? cfg.prefixo : '') + String(posicao + 1).padStart(2, '0');
  }
  function codigoSulcacao(posicao) { return codigoAmostraModulo('sulcacao', posicao); }
  // Preenchidos por etapa (valor numerico presente), entre as 50 amostras.
  function contagemEtapas(inspecao, modulo) {
    var lista = listaModulo(inspecao, modulo) || [];
    return etapasModulo(modulo).map(function (etapa, idx) {
      var preenchidos = 0;
      for (var n = 0; n < MAX_AMOSTRAS_POR_MODULO; n++) {
        if (lista[n] && num(lista[n][etapa.campo]) !== null) preenchidos++;
      }
      return { etapa: idx, campo: etapa.campo, rotulo: etapa.rotulo, curto: etapa.curto,
        unidade: etapa.unidade, padrao: etapa.padrao,
        preenchidos: preenchidos, total: MAX_AMOSTRAS_POR_MODULO };
    });
  }
  function primeiraPosicaoVazia(inspecao, modulo, etapaIdx) {
    var lista = listaModulo(inspecao, modulo) || [];
    var campo = etapasModulo(modulo)[etapaIdx].campo;
    for (var n = 0; n < MAX_AMOSTRAS_POR_MODULO; n++) {
      if (!lista[n] || num(lista[n][campo]) === null) return n;
    }
    return 0; // etapa completa: volta a primeira amostra para revisar/corrigir
  }
  // Estado da coleta {etapa, posicao, concluida}, guardado na inspecao em
  // <modulo>Coleta (ex.: mudaColeta, sulcacaoColeta, toleteColeta,
  // distribuicaoColeta). Sem estado salvo, deriva dos dados: primeira
  // etapa incompleta, na primeira posicao vazia dela (tudo preenchido =
  // concluida).
  function estadoColeta(inspecao, modulo) {
    var etapas = etapasModulo(modulo);
    if (!inspecao || !etapas.length) return { etapa: 0, posicao: 0, concluida: false };
    var chave = modulo + 'Coleta';
    var salvo = inspecao[chave];
    if (salvo && typeof salvo === 'object' && isFinite(salvo.etapa) && isFinite(salvo.posicao)) {
      var etapaSalva = Math.floor(salvo.etapa);
      if (modulo === 'distribuicao' && salvo.versao !== 3) {
        // Estados antigos da distribuicao: sem 'versao', os indices eram
        // total=0, viaveis=1, inviaveis=2, peso=3, cana=4; na versao 2,
        // viaveis=0, inviaveis=1, peso=2, cana=3. Agora total e cana
        // (t/ha) sao calculados e sairam das etapas (viaveis=0,
        // inviaveis=1, peso=2). Desloca/limita para a etapa nova
        // correspondente (cana antiga cai no Peso), sem perder a posicao
        // nem concluir de novo.
        if (!salvo.versao) etapaSalva = Math.max(0, etapaSalva - 1);
        etapaSalva = Math.min(etapas.length - 1, etapaSalva);
      }
      inspecao[chave] = {
        etapa: Math.min(etapas.length - 1, Math.max(0, etapaSalva)),
        posicao: Math.min(MAX_AMOSTRAS_POR_MODULO - 1, Math.max(0, Math.floor(salvo.posicao))),
        concluida: !!salvo.concluida
      };
      if (modulo === 'distribuicao') inspecao[chave].versao = 3;
      return inspecao[chave];
    }
    var contagem = contagemEtapas(inspecao, modulo);
    var etapa = contagem.findIndex(function (c) { return c.preenchidos < c.total; });
    inspecao[chave] = etapa === -1
      ? { etapa: etapas.length - 1, posicao: MAX_AMOSTRAS_POR_MODULO - 1, concluida: true }
      : { etapa: etapa, posicao: primeiraPosicaoVazia(inspecao, modulo, etapa), concluida: false };
    if (modulo === 'distribuicao') inspecao[chave].versao = 3;
    return inspecao[chave];
  }
  // Garante a amostra da posicao (cria as intermediarias em branco com
  // codigo do modulo 01..50, sem tocar nas existentes nem nos outros
  // indicadores/observacoes).
  function garantirAmostra(inspecao, modulo, posicao, gerarId) {
    var cfg = MODULOS_AMOSTRAS[modulo];
    if (!cfg) return null;
    if (!Array.isArray(inspecao[cfg.lista])) inspecao[cfg.lista] = [];
    var lista = inspecao[cfg.lista];
    while (lista.length <= posicao && lista.length < MAX_AMOSTRAS_POR_MODULO) {
      var n = lista.length;
      var codigo = codigoAmostraModulo(modulo, n);
      if (lista.some(function (a) { return String(a.codigo || '').toUpperCase() === codigo; })) {
        codigo = codigo + ' (sequencial)';
      }
      lista.push(amostraModuloVazia(modulo, codigo,
        gerarId ? gerarId() : modulo + '-seq-' + (n + 1)));
    }
    return lista[posicao] || null;
  }
  function amostraAtualColeta(inspecao, modulo) {
    var estado = estadoColeta(inspecao, modulo);
    var lista = listaModulo(inspecao, modulo) || [];
    return lista[estado.posicao] || null;
  }
  // Volta/avanca para uma etapa (corrigir): comeca na primeira posicao
  // vazia dela, ou na primeira amostra se ja estiver completa. Nao apaga nada.
  function definirEtapa(inspecao, modulo, etapaIdx) {
    var estado = estadoColeta(inspecao, modulo);
    estado.etapa = Math.min(etapasModulo(modulo).length - 1,
      Math.max(0, Math.floor(etapaIdx) || 0));
    estado.posicao = primeiraPosicaoVazia(inspecao, modulo, estado.etapa);
    estado.concluida = false;
    return estado;
  }
  function avancarColeta(inspecao, modulo) {
    var estado = estadoColeta(inspecao, modulo);
    var resultado = { etapaAnterior: estado.etapa, posicaoAnterior: estado.posicao,
      avancouEtapa: false, concluida: false };
    if (estado.posicao < MAX_AMOSTRAS_POR_MODULO - 1) {
      estado.posicao++;
    } else if (estado.etapa < etapasModulo(modulo).length - 1) {
      estado.etapa++; estado.posicao = 0; resultado.avancouEtapa = true;
    } else {
      estado.concluida = true; resultado.concluida = true;
    }
    resultado.estado = estado;
    return resultado;
  }
  // Registra o valor da etapa/posicao atual e avanca uma posicao (na
  // posicao 50, avanca para a proxima etapa; no fim da ultima etapa,
  // conclui). Valor vazio/invalido nao registra nem avanca.
  function registrarValorSequencial(inspecao, modulo, valor, gerarId) {
    var estado = estadoColeta(inspecao, modulo);
    if (estado.concluida) return { ok: false, motivo: 'concluida', estado: estado };
    if (num(valor) === null) return { ok: false, motivo: 'vazio', estado: estado };
    var etapa = etapasModulo(modulo)[estado.etapa];
    var amostra = garantirAmostra(inspecao, modulo, estado.posicao, gerarId);
    amostra[etapa.campo] = String(valor).trim();
    var avanco = avancarColeta(inspecao, modulo);
    return { ok: true, campo: etapa.campo, codigo: amostra.codigo,
      etapaAnterior: avanco.etapaAnterior, posicaoAnterior: avanco.posicaoAnterior,
      avancouEtapa: avanco.avancouEtapa, concluida: avanco.concluida, estado: estado };
  }
  // Pular explicitamente: avanca sem preencher e sem contar como
  // preenchido (o valor que ja existia na posicao, se houver, fica).
  function pularSequencial(inspecao, modulo) {
    var estado = estadoColeta(inspecao, modulo);
    if (estado.concluida) return { ok: false, motivo: 'concluida', estado: estado };
    var avanco = avancarColeta(inspecao, modulo);
    return { ok: true, pulou: true, etapaAnterior: avanco.etapaAnterior,
      posicaoAnterior: avanco.posicaoAnterior, avancouEtapa: avanco.avancouEtapa,
      concluida: avanco.concluida, estado: estado };
  }
  // Voltar uma posicao (corrigir o valor anterior), sem apagar nada.
  function voltarSequencial(inspecao, modulo) {
    var estado = estadoColeta(inspecao, modulo);
    estado.concluida = false;
    if (estado.posicao > 0) estado.posicao--;
    else if (estado.etapa > 0) { estado.etapa--; estado.posicao = MAX_AMOSTRAS_POR_MODULO - 1; }
    return estado;
  }
  // Atalhos do Modulo 03 (compatibilidade com o comportamento ja publicado).
  function contagemEtapasSulcacao(inspecao) { return contagemEtapas(inspecao, 'sulcacao'); }
  function estadoColetaSulcacao(inspecao) { return estadoColeta(inspecao, 'sulcacao'); }
  function garantirAmostraSulcacao(inspecao, posicao, gerarId) {
    return garantirAmostra(inspecao, 'sulcacao', posicao, gerarId);
  }
  function amostraAtualColetaSulcacao(inspecao) { return amostraAtualColeta(inspecao, 'sulcacao'); }
  function definirEtapaSulcacao(inspecao, etapaIdx) { return definirEtapa(inspecao, 'sulcacao', etapaIdx); }
  function registrarValorSequencialSulcacao(inspecao, valor, gerarId) {
    return registrarValorSequencial(inspecao, 'sulcacao', valor, gerarId);
  }
  function pularSequencialSulcacao(inspecao) { return pularSequencial(inspecao, 'sulcacao'); }
  function voltarSequencialSulcacao(inspecao) { return voltarSequencial(inspecao, 'sulcacao'); }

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
    { id: 'muda.viaveisPct', modulo: 'muda', nome: 'Gemas viáveis (calculado automaticamente)', unidade: '%', min: 80, max: null,
      valor: function (a) { return pct(gemasViaveisMuda(a.muda), a.muda && a.muda.totalGemas); } },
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
      valor: function (a, c) { return pct(gemasViaveisTolete(a.tolete), denominadorTolete(a, c)); } },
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
    { id: 'distribuicao.tonHa', modulo: 'distribuicao', nome: 'Cana plantada (calculado automaticamente)', unidade: 't/ha', min: 10, max: 25,
      valor: function (a) { return canaTonHaDistribuicao(a.distribuicao); } }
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

  // ---- Relatorio no modelo oficial FSG-AUDI-0004 / R-00 ----
  // Itens de inspecao e padroes exatamente como no formulario da Usina
  // Alto Alegre S/A - Unidade Floresta (Auditoria Operacional-AUDI).
  // Sem "projeto de sulcacao" (excluido a pedido do usuario).
  var ITENS_MODELO = {
    muda: [
      { id: 'muda.diametro', nome: 'Diâmetro de Colmos', unidade: 'mm' },
      { id: 'muda.viaveisPct', nome: 'Gemas Viáveis', unidade: '%' },
      { id: 'muda.brocadasPct', nome: 'Gemas Brocadas', unidade: '%' },
      { id: 'muda.intumescidasPct', nome: 'Gemas Intumescidas', unidade: '%' }
    ],
    sulcacao: [
      { id: 'sulcacao.profundidade', nome: 'Profundidade da Sulcação', unidade: 'cm' },
      { id: 'sulcacao.cobricao', nome: 'Camada de Solo sobre a Cana após Cobrição', unidade: 'cm' },
      { id: 'sulcacao.paralelismo', nome: 'Paralelismo entre passadas', unidade: 'm' }
    ],
    tolete: [
      { id: 'tolete.comprimento', nome: 'Comprimento dos Toletes', unidade: 'cm' },
      { id: 'tolete.numGemas', nome: 'Nº de Gemas por tolete', unidade: 'un.' },
      { id: 'tolete.viaveisPct', nome: 'Gemas Viáveis por Tolete', unidade: '%' },
      { id: 'tolete.arranquioPct', nome: 'Danos na Gema por Arranquio', unidade: '%' },
      { id: 'tolete.rachaduraPct', nome: 'Danos na Gema por Rachadura', unidade: '%' },
      { id: 'tolete.brocaPct', nome: 'Danos na Gema por Broca', unidade: '%' },
      { id: 'tolete.intumescidasPct', nome: 'Gemas Intumescidas', unidade: '%' }
    ],
    distribuicao: [
      { id: 'distribuicao.viaveisMetro', nome: 'Gemas Viáveis por Metro linear', unidade: 'un.' },
      { id: 'distribuicao.pesoKgMetro', nome: 'Cana Plantada por metro linear', unidade: 'kg/m/L' },
      { id: 'distribuicao.tonHa', nome: 'Cana Plantada', unidade: 't/ha' }
    ]
  };
  var NOMES_MODULO_MODELO = {
    muda: 'PROCEDÊNCIA E QUALIDADE DA MUDA (TCPM)',
    sulcacao: 'QUALIDADE DA SULCAÇÃO E COBRIÇÃO (TCPL)',
    tolete: 'QUALIDADE DO TOLETE (TCPL)',
    distribuicao: 'DISTRIBUIÇÃO DO TOLETE (TCPL)'
  };
  // Padrao como escrito no modelo: "16 a 32", ">= 80", "<= 10", "1,50 a 1,70".
  function padraoModeloTexto(ind) {
    if (!ind) return '—';
    // Casas decimais como impressas no modelo.
    if (ind.id === 'sulcacao.paralelismo') return '1,50 a 1,70';
    if (ind.id === 'distribuicao.pesoKgMetro') return '1,2 a 3,0';
    var f = function (v) {
      var t = (Math.round(v * 100) / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
      return t.replace('.', ',');
    };
    if (ind.min !== null && ind.max !== null) return f(ind.min) + ' a ' + f(ind.max);
    if (ind.min !== null) return '>= ' + f(ind.min);
    if (ind.max !== null) return '<= ' + f(ind.max);
    return '—';
  }
  // Colunas da tabela unica "DADOS COLETADOS NA INSPECAO DO PLANTIO
  // MECANIZADO" (50 amostras em linhas, modulos lado a lado). 'indicador'
  // liga a coluna ao bloco PARAMETROS DA QUALIDADE (dentro/abaixo/acima);
  // null = sem padrao no modelo (traco honesto, sem inventar).
  var COLUNAS_DADOS_MODELO = [
    { modulo: 'muda', chave: 'altura', rotulo: 'Altura (cm)', indicador: null,
      valor: function (a) { return num(a.altura); } },
    { modulo: 'muda', chave: 'diametro', rotulo: 'Diâmetro (mm)', indicador: 'muda.diametro',
      valor: function (a) { return num(a.diametro); } },
    { modulo: 'muda', chave: 'totalGemas', rotulo: 'Total Gemas', indicador: 'muda.viaveisPct',
      valor: function (a) { return num(a.totalGemas); } },
    { modulo: 'muda', chave: 'brocadas', rotulo: 'Broca', indicador: 'muda.brocadasPct',
      valor: function (a) { return num(a.brocadas); } },
    { modulo: 'muda', chave: 'intumescidas', rotulo: 'Entumescidas', indicador: 'muda.intumescidasPct',
      valor: function (a) { return num(a.intumescidas); } },
    { modulo: 'sulcacao', chave: 'profundidade', rotulo: 'Sulcação (cm)', indicador: 'sulcacao.profundidade',
      valor: function (a) { return num(a.profundidade); } },
    { modulo: 'sulcacao', chave: 'cobricao', rotulo: 'Cobrição (cm)', indicador: 'sulcacao.cobricao',
      valor: function (a) { return num(a.cobricao); } },
    { modulo: 'sulcacao', chave: 'paralelismo', rotulo: 'Paralelismo (m)', indicador: 'sulcacao.paralelismo',
      valor: function (a) { return num(a.paralelismo); } },
    { modulo: 'tolete', chave: 'comprimento', rotulo: 'Comprimento (cm)', indicador: 'tolete.comprimento',
      valor: function (a) { return num(a.comprimento); } },
    { modulo: 'tolete', chave: 'numGemas', rotulo: 'Total Gemas por tolete', indicador: 'tolete.numGemas',
      valor: function (a) { return num(a.numGemas); } },
    { modulo: 'tolete', chave: 'viaveisCalc', rotulo: 'Total Gemas Viáveis', indicador: 'tolete.viaveisPct',
      valor: function (a) { return gemasViaveisTolete(a); } },
    { modulo: 'tolete', chave: 'danosArranquio', rotulo: 'Arranquio', indicador: 'tolete.arranquioPct',
      valor: function (a) { return num(a.danosArranquio); } },
    { modulo: 'tolete', chave: 'danosRachadura', rotulo: 'Rachadura', indicador: 'tolete.rachaduraPct',
      valor: function (a) { return num(a.danosRachadura); } },
    { modulo: 'tolete', chave: 'danosBroca', rotulo: 'Broca', indicador: 'tolete.brocaPct',
      valor: function (a) { return num(a.danosBroca); } },
    { modulo: 'tolete', chave: 'intumescidasTolete', rotulo: 'Entumescidas', indicador: 'tolete.intumescidasPct',
      valor: function (a) { return num(a.intumescidas); } },
    { modulo: 'distribuicao', chave: 'totalGemasMetroCalc', rotulo: 'Total de Gemas (m/L)', indicador: null,
      valor: function (a) { return totalGemasDistribuicao(a); } },
    { modulo: 'distribuicao', chave: 'inviaveisMetro', rotulo: 'Gemas Inviáveis (m/L)', indicador: null,
      valor: function (a) { return num(a.inviaveisMetro); } },
    { modulo: 'distribuicao', chave: 'viaveisMetro', rotulo: 'Gemas Viáveis (m/L)', indicador: 'distribuicao.viaveisMetro',
      valor: function (a) { return num(a.viaveisMetro); } },
    { modulo: 'distribuicao', chave: 'pesoKgMetro', rotulo: 'Cana Plantada (kg/m/L)', indicador: 'distribuicao.pesoKgMetro',
      valor: function (a) { return num(a.pesoKgMetro); } },
    { modulo: 'distribuicao', chave: 'tonHaCalc', rotulo: 'Cana (t/ha)', indicador: 'distribuicao.tonHa',
      valor: function (a) { return canaTonHaDistribuicao(a); } }
  ];
  // Dados estruturados do relatorio modelo: classificacao geral, itens
  // por modulo (% dentro / % fora padrao / status), linhas 1..50 dos
  // dados coletados (valor da posicao N de cada modulo, calculados
  // inclusos), quantidade/media por coluna e parametros da qualidade
  // (dentro/abaixo/acima em % dos avaliados). Sem dado = null (traco
  // honesto na tela, nunca 100% inventado).
  function dadosRelatorioModelo(inspecao, config) {
    var r = resumoInspecao(inspecao, config);
    var stats = {};
    r.porIndicador.forEach(function (s) { stats[s.id] = s; });
    var modulos = Object.keys(ITENS_MODELO).map(function (modulo) {
      var itens = ITENS_MODELO[modulo].map(function (item) {
        var ind = INDICADORES.find(function (x) { return x.id === item.id; });
        var s = stats[item.id];
        var pctDentro = s ? s.conformidade : null;
        return { id: item.id, nome: item.nome, unidade: item.unidade,
          padrao: padraoModeloTexto(ind), n: s ? s.n : 0,
          pctDentro: pctDentro,
          pctFora: pctDentro === null ? null : 100 - pctDentro,
          status: classificar(pctDentro) };
      });
      return { modulo: modulo, nome: NOMES_MODULO_MODELO[modulo], itens: itens,
        conformidade: r.porModulo[modulo].conformidade,
        classificacao: r.porModulo[modulo].classificacao };
    });
    var listas = {};
    Object.keys(ITENS_MODELO).forEach(function (modulo) {
      listas[modulo] = amostrasDoModulo(inspecao, modulo)
        .map(function (a) { return (a && a[modulo]) || {}; });
    });
    var linhas = [];
    for (var n = 0; n < MAX_AMOSTRAS_POR_MODULO; n++) {
      linhas.push({ amostra: n + 1, valores: COLUNAS_DADOS_MODELO.map(function (col) {
        var amostra = listas[col.modulo][n];
        return amostra ? col.valor(amostra) : null;
      }) });
    }
    var colunas = COLUNAS_DADOS_MODELO.map(function (col, idx) {
      var valores = linhas.map(function (l) { return l.valores[idx]; })
        .filter(function (v) { return v !== null && v !== undefined && isFinite(v); });
      var s = col.indicador ? stats[col.indicador] : null;
      var ind = col.indicador
        ? INDICADORES.find(function (x) { return x.id === col.indicador; }) : null;
      return { modulo: col.modulo, chave: col.chave, rotulo: col.rotulo,
        indicador: col.indicador, quantidade: valores.length,
        media: valores.length
          ? valores.reduce(function (soma, v) { return soma + v; }, 0) / valores.length : null,
        padrao: ind ? padraoModeloTexto(ind) + (ind.unidade === '%' ? '%' : ' ' + ind.unidade) : '—',
        dentroPct: s && s.n ? (s.dentro / s.n) * 100 : null,
        abaixoPct: s && s.n ? (s.abaixo / s.n) * 100 : null,
        acimaPct: s && s.n ? (s.acima / s.n) * 100 : null };
    });
    return { resumo: r, conformidadeGeral: r.conformidadeGeral,
      classificacaoGeral: r.classificacaoGeral, modulos: modulos,
      dados: { colunas: colunas, linhas: linhas } };
  }

  function padraoTexto(ind) {
    var f = function (v) { return String(v).replace('.', ','); };
    if (ind.min !== null && ind.max !== null) return f(ind.min) + ' a ' + f(ind.max) + ' ' + ind.unidade;
    if (ind.min !== null) return 'mín. ' + f(ind.min) + ' ' + ind.unidade;
    if (ind.max !== null) return 'máx. ' + f(ind.max) + ' ' + ind.unidade;
    return '—';
  }

  return { num: num, pct: pct, statusValor: statusValor, classificar: classificar,
    setorLoteTexto: setorLoteTexto, parseSetorLote: parseSetorLote,
    denominadorTolete: denominadorTolete, MODULOS: MODULOS, INDICADORES: INDICADORES,
    MAX_AMOSTRAS_MUDA: MAX_AMOSTRAS_MUDA, CAMPOS_MUDA: CAMPOS_MUDA,
    amostraMudaVazia: amostraMudaVazia, temDadosMuda: temDadosMuda,
    podeAdicionarMuda: podeAdicionarMuda, gemasViaveisMuda: gemasViaveisMuda,
    percentuaisMuda: percentuaisMuda,
    migrarMuda: migrarMuda, resumoMuda: resumoMuda,
    MAX_AMOSTRAS_POR_MODULO: MAX_AMOSTRAS_POR_MODULO, MODULOS_AMOSTRAS: MODULOS_AMOSTRAS,
    amostraModuloVazia: amostraModuloVazia, temDadosModulo: temDadosModulo,
    listaModulo: listaModulo, podeAdicionarAmostra: podeAdicionarAmostra,
    gemasViaveisTolete: gemasViaveisTolete, totalGemasDistribuicao: totalGemasDistribuicao,
    canaTonHaDistribuicao: canaTonHaDistribuicao,
    percentuaisTolete: percentuaisTolete, migrarModulos: migrarModulos,
    amostrasDoModulo: amostrasDoModulo, resumoModulo: resumoModulo,
    ETAPAS_POR_MODULO: ETAPAS_POR_MODULO, etapasModulo: etapasModulo,
    codigoAmostraModulo: codigoAmostraModulo, contagemEtapas: contagemEtapas,
    estadoColeta: estadoColeta, garantirAmostra: garantirAmostra,
    amostraAtualColeta: amostraAtualColeta, definirEtapa: definirEtapa,
    registrarValorSequencial: registrarValorSequencial,
    pularSequencial: pularSequencial, voltarSequencial: voltarSequencial,
    ETAPAS_SULCACAO: ETAPAS_SULCACAO, codigoSulcacao: codigoSulcacao,
    contagemEtapasSulcacao: contagemEtapasSulcacao,
    estadoColetaSulcacao: estadoColetaSulcacao,
    garantirAmostraSulcacao: garantirAmostraSulcacao,
    amostraAtualColetaSulcacao: amostraAtualColetaSulcacao,
    definirEtapaSulcacao: definirEtapaSulcacao,
    registrarValorSequencialSulcacao: registrarValorSequencialSulcacao,
    pularSequencialSulcacao: pularSequencialSulcacao,
    voltarSequencialSulcacao: voltarSequencialSulcacao,
    estatisticasIndicador: estatisticasIndicador, resumoInspecao: resumoInspecao, padraoTexto: padraoTexto,
    ITENS_MODELO: ITENS_MODELO, NOMES_MODULO_MODELO: NOMES_MODULO_MODELO,
    COLUNAS_DADOS_MODELO: COLUNAS_DADOS_MODELO, padraoModeloTexto: padraoModeloTexto,
    dadosRelatorioModelo: dadosRelatorioModelo };
});
