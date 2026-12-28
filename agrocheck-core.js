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
  var CAMPOS_MUDA = ['altura', 'diametro', 'totalGemas', 'viaveis', 'brocadas', 'intumescidas', 'observacoes'];
  function amostraMudaVazia(codigo, id) {
    var a = { id: id || '', codigo: codigo || '' };
    CAMPOS_MUDA.forEach(function (c) { a[c] = ''; });
    return a;
  }
  function temDadosMuda(muda) {
    if (!muda) return false;
    return CAMPOS_MUDA.some(function (c) {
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
      viaveisPct: pct(a.viaveis, a.totalGemas),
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
        return nova;
      });
    } else {
      inspecao.mudaAmostras = [amostraMudaVazia('M01', 'muda-1')];
    }
    return true;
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
    { id: 'muda.viaveisPct', modulo: 'muda', nome: 'Gemas viáveis', unidade: '%', min: 80, max: null,
      valor: function (a) { return pct(a.muda && a.muda.viaveis, a.muda && a.muda.totalGemas); } },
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

  // Resumo completo de uma inspecao: por indicador, por modulo e geral
  // (media dos indicadores de conformidade, pesos iguais; sem dados = nao classificado).
  // Resumo do Modulo 02 considerando TODAS as amostras de muda preenchidas.
  function resumoMuda(inspecao) {
    var lista = (inspecao && Array.isArray(inspecao.mudaAmostras))
      ? inspecao.mudaAmostras.map(function (m) { return { muda: m || {} }; })
      : ((inspecao && inspecao.amostras) || []);
    var porIndicador = INDICADORES.filter(function (i) { return i.modulo === 'muda'; })
      .map(function (ind) { return estatisticasIndicador(ind, lista, null); });
    var conf = mediaDe(porIndicador.map(function (i) { return i.conformidade; }));
    return { porIndicador: porIndicador, conformidade: conf, classificacao: classificar(conf),
      total: (inspecao && Array.isArray(inspecao.mudaAmostras)) ? inspecao.mudaAmostras.length : lista.length,
      naoConformidades: porIndicador.reduce(function (s, i) { return s + i.abaixo + i.acima; }, 0) };
  }

  function resumoInspecao(inspecao, config) {
    var amostras = (inspecao && inspecao.amostras) || [];
    // Muda vem da lista propria (mudaAmostras) quando existe; senao, formato antigo.
    var amostrasMuda = (inspecao && Array.isArray(inspecao.mudaAmostras))
      ? inspecao.mudaAmostras.map(function (m) { return { muda: m || {} }; }) : amostras;
    var porIndicador = INDICADORES.map(function (ind) {
      return estatisticasIndicador(ind, ind.modulo === 'muda' ? amostrasMuda : amostras, config);
    });
    var porModulo = {};
    Object.keys(MODULOS).forEach(function (m) {
      var confs = porIndicador.filter(function (i) { return i.modulo === m; }).map(function (i) { return i.conformidade; });
      var conf = mediaDe(confs);
      porModulo[m] = { nome: MODULOS[m], conformidade: conf, classificacao: classificar(conf),
        naoConformidades: porIndicador.filter(function (i) { return i.modulo === m; })
          .reduce(function (s, i) { return s + i.abaixo + i.acima; }, 0) };
    });
    var geral = mediaDe(porIndicador.map(function (i) { return i.conformidade; }));
    return {
      porIndicador: porIndicador, porModulo: porModulo,
      conformidadeGeral: geral, classificacaoGeral: classificar(geral),
      totalAmostras: amostras.length,
      totalMudaAmostras: amostrasMuda.length,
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
    estatisticasIndicador: estatisticasIndicador, resumoInspecao: resumoInspecao, padraoTexto: padraoTexto };
});
