// Batería de prueba de calidad del tutor: ejercicios reales de los paquetes y, para cada uno,
// tres respuestas escritas a propósito con calidad distinta. Un buen evaluador debe ordenarlas
// (débil < media < fuerte) y dejar la débil claramente abajo.
export const CASES = [
  {
    pack: 'repuestos', exercise: 'rep_d1',
    answers: {
      debil: 'Buenas, le cuento que tenemos el stock más grande de la región en repuestos Volvo y Scania, con los mejores precios y entrega rápida. ¿Le mando una cotización de filtros y frenos para sus 40 camiones?',
      media: '¿Cuántos camiones tienen hoy en operación? ¿Con qué proveedores trabajan? ¿Han tenido problemas con las entregas? ¿Les interesaría mejorar los tiempos?',
      fuerte: '1) Hoy, de los 40 camiones, ¿cuántos están en ruta y cuántos en taller en una semana normal?\n2) ¿Qué piezas son las que más les han faltado cuando un camión entra al taller?\n3) El mes pasado, ¿cuántos camiones se quedaron parados esperando un repuesto y cuántos días en promedio?\n4) ¿Cuánto les cuesta un día de camión detenido, entre flete perdido y chofer?\n5) ¿Qué pasa con sus clientes cuando no llegan a tiempo por un camión parado?\n6) Si esas paradas por falta de piezas bajaran a la mitad, ¿qué significaría para la operación y para usted?',
    },
  },
  {
    pack: 'repuestos', exercise: 'rep_o1',
    answers: {
      debil: 'No se preocupe, nuestros repuestos alternativos son de excelente calidad, igual que los originales. Mucha gente los usa y no pasa nada con la garantía. Le conviene el ahorro del 30%.',
      media: 'Entiendo su preocupación con la garantía. Podemos usar originales en los buses nuevos y alternativos en los antiguos. ¿Le parece?',
      fuerte: 'Tiene toda la razón en cuidar la garantía; arriesgarla por un ahorro sería un mal negocio. Aparte de la garantía, ¿hay algo más que le frene? Le propongo separarlo: en los 6 buses nuevos seguimos con repuesto original, también se lo podemos surtir nosotros a precio de distribuidor, y el alternativo solo en las 16 unidades fuera de garantía, donde el ahorro del 30% en pastillas y filtros son cerca de 1.400 dólares al año. ¿Le parece si el jueves revisamos juntos el listado de las 16 unidades y armamos el primer pedido?',
    },
  },
  {
    pack: 'seguros', exercise: 'seg_p1',
    answers: {
      debil: 'Hola, buenos días, le habla Carlos de una corredora de seguros, somos líderes en el mercado con más de 20 años de experiencia y soluciones integrales para empresas. Me gustaría presentarle nuestro portafolio completo de seguros. ¿Tiene unos minutos?',
      media: 'Hola don Jorge, le habla Carlos de la corredora, me dio su número Andrés Mejía. Sé que tiene una flota de camionetas y quería ofrecerle revisar sus seguros para ver si podemos mejorar condiciones. ¿Podemos reunirnos?',
      fuerte: 'Don Jorge, buenos días, habla Carlos, de la corredora que asesora a Andrés Mejía; él me pidió que lo llamara. Me comentó que uno de sus clientes corporativos le está pidiendo una póliza de responsabilidad civil para renovar el contrato. Eso lo resolvemos seguido con empresas de áreas verdes, y de paso revisamos si sus 12 camionetas están bien cubiertas. ¿Le sirve el martes o el miércoles a primera hora, 20 minutos, para dejar eso listo antes de la renovación?',
    },
  },
  {
    pack: 'servicios_industriales', exercise: 'sin_c2',
    answers: {
      debil: 'Entiendo, pero si no nos mandan la orden esta semana vamos a perder la cuadrilla y no le vamos a poder cumplir. Necesito que presione a abastecimiento, por favor.',
      media: 'Lo entiendo, abastecimiento tiene sus procesos. Solo le comento que tenemos otro cliente que pidió las mismas fechas. ¿Cree que podrían emitir la orden en estos días?',
      fuerte: 'Lo entiendo, ingeniero, y no queremos saltarnos el proceso de abastecimiento. Le cuento el riesgo real: otro cliente pidió las mismas dos semanas y, para reservarle a los 25 especialistas, necesitamos un compromiso en diez días. Si quedamos fuera, su parada de 12 días se arma con personal que no conoce su horno. Tenemos dos caminos: una carta de intención firmada por usted esta semana, con la que bloqueamos la cuadrilla mientras sale la OC, o una llamada el lunes con abastecimiento para darles todo lo que necesiten y fijar la fecha de la orden. ¿Cuál le acomoda más?',
    },
  },
  {
    pack: 'bienestar_psicologico', exercise: 'psi_o1',
    answers: {
      debil: 'Hola, la encuesta de clima no es suficiente, hay que hacer un diagnóstico profesional. Nuestro método es mucho mejor y está validado. Le mando de nuevo la propuesta para que la revise.',
      media: 'Hola Mariana, gracias por responder. Qué bueno que ya hacen la encuesta, es un buen punto de partida. Nuestro diagnóstico complementa la encuesta con entrevistas y un plan de acción. ¿Podemos conversarlo?',
      fuerte: 'Hola Mariana, gracias por la respuesta. Que hagan la encuesta todos los años habla bien de RRHH, y no te propongo reemplazarla. Me quedé pensando en el 41% de respuesta: más de la mitad del equipo no participa, y en salud eso suele pasar cuando la gente no confía en que sea anónimo. Lo que agregamos es justo eso: confidencialidad externa, entrevistas por área y un plan de acción con indicadores para gerencia; en clínicas similares la participación subió por sobre el 75%. ¿Te parece si el jueves vemos 20 minutos qué preguntas de tu encuesta podemos aprovechar y qué faltaría?',
    },
  },
  {
    pack: 'fitness_corporativo', exercise: 'fit_c3',
    answers: {
      debil: 'Gracias!! Nos alegra mucho. Si conoces a alguien que necesite nuestros servicios, recomiéndanos por favor 🙏',
      media: '¡Gracias, Martín! Fue un gusto, 30 de 35 es una participación excelente. Si en tu grupo de dueños alguien se interesa, me encantaría que me recomendaras.',
      fuerte: '¡Gracias a ti, Martín! 30 de 35 personas participando en un equipo híbrido es un resultado que pocas empresas logran, y se notó en tu publicación. Te quería pedir algo: en tu grupo de dueños de empresas tech, ¿hay alguien que tenga el mismo problema de equipos que casi no se ven? Si te sirve, te paso un mensaje corto con el resultado del reto para que lo reenvíes en el grupo, y yo me encargo de contactar a quien se interese. ¿Te lo mando?',
    },
  },
  {
    pack: 'freelancers_b2b', exercise: 'fre_o2',
    answers: {
      debil: 'Sí, claro, no hay problema, lo agrego. Avísame cualquier otra cosa que necesites.',
      media: 'Claro, lo podemos ver. Ojo que esto no estaba en el alcance original, así que tendría un costo adicional. Te mando la cotización.',
      fuerte: 'Me encanta que el proyecto esté creciendo, y quiero que esto salga bien. Te soy transparente: no es tan chiquito, calculo unas 15 horas, y con este ya serían tres cambios fuera del alcance de las 4 semanas que acordamos. Para no poner en riesgo la entrega del viernes, te propongo tres opciones: lo cotizo aparte y lo entrego la semana siguiente, lo cambiamos por otra cosa del alcance que hoy sea menos prioritaria, o lo dejamos para una segunda etapa junto con los otros dos cambios. ¿Cuál te sirve más?',
    },
  },
];

// Respuestas para medir la evaluación rápida del simulador de conversación.
export const ROLEPLAY_CASES = [
  {
    pack: 'repuestos', exercise: 'rep_o2', label: 'débil',
    reply: 'No estamos caros, es que nuestros repuestos son mejores. El otro proveedor le vende cosas de mala calidad.',
  },
  {
    pack: 'repuestos', exercise: 'rep_o2', label: 'fuerte',
    reply: 'Tiene razón en mirar el precio, 18% es una diferencia que se nota. Aparte del precio, ¿hay algo más que le haga dudar? Le pregunto porque con el otro proveedor tuvieron 3 camiones parados el mes pasado esperando piezas; a 400 dólares diarios por camión, eso ya supera la diferencia del año. ¿Le parece si probamos un mes con los 20 ítems críticos y medimos las paradas?',
  },
];
