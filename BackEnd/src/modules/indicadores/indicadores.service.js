const repository = require('./indicadores.repository');

class IndicadoresService {
  obtener(filtros) {
    const { porEstado, horas, incidencias } = repository.resumen(filtros);
    const totalPedidos = Object.values(porEstado).reduce((suma, n) => suma + n, 0);

    return {
      total_pedidos: totalPedidos,
      por_estado: porEstado,
      // "En tránsito" agrupa los envíos que ya salieron del registro y aún no se resuelven
      en_transito: porEstado.EN_TRANSITO + porEstado.EN_RUTA,
      entregados: porEstado.ENTREGADO,
      no_entregados: porEstado.NO_ENTREGADO,
      tiempo_promedio_entrega_horas: horas === null ? null : Math.round(horas * 100) / 100,
      incidencias: {
        total: incidencias.total,
        abiertas: incidencias.abiertas,
        resueltas: incidencias.total - incidencias.abiertas,
        pedidos_con_incidencia: incidencias.pedidos_con_incidencia,
      },
      // Porcentaje de pedidos que tuvieron al menos una incidencia
      tasa_incidencia_porcentaje:
        totalPedidos === 0 ? 0 : Math.round((incidencias.pedidos_con_incidencia / totalPedidos) * 10000) / 100,
    };
  }
}

module.exports = new IndicadoresService();
