import type { Exercise } from '../db/types';
import { normalizeName } from './routineImport';

// Guías breves de ejercicios: cómo se hace, puntos clave y error típico.
// Se buscan por nombre (sin tildes ni mayúsculas), así también sirven para los
// ejercicios que se crean al importar una rutina. Son orientación general, no
// reemplazan a un entrenador ni a un profesional de la salud.

export interface Guide {
  /** Qué hay que hacer, en 1-3 frases. */
  how: string;
  /** Puntos clave para sentir o vigilar. */
  cues?: string[];
  /** Error más común. */
  mistake?: string;
}

const g = (how: string, cues?: string[], mistake?: string): Guide => ({ how, ...(cues && { cues }), ...(mistake && { mistake }) });

const GUIDES: Record<string, Guide> = {
  /* ---------------- Levantamientos principales ---------------- */
  Sentadilla: g(
    'Barra sobre los trapecios (barra alta). Baja controlado hasta la profundidad que domines con la espalda neutra y sube empujando el suelo.',
    ['Pies a la anchura de los hombros, puntas ligeramente abiertas', 'Rodillas siguen la línea de los pies', 'Abdomen firme antes de bajar'],
    'Dejar que la espalda baja se redondee abajo o que las rodillas se vayan hacia dentro.',
  ),
  'Sentadilla low bar': g('Barra sobre la parte trasera de los hombros, tronco algo más inclinado. Baja y sube con la cadera atrás.', ['Codos atrás y muñecas lo más neutras posible'], 'Forzar un agarre que molesta la muñeca o el hombro.'),
  'Sentadilla con pausa': g(
    'Sentadilla normal con una pausa de 1-2 s abajo, sin relajar el tronco, y subida sin rebote.',
    ['Mantén el abdomen firme durante la pausa', 'Sube empujando el suelo, sin dar un tirón'],
    'Relajar la espalda en la pausa y usar el rebote para salir.',
  ),
  'Sentadilla frontal': g('Barra apoyada en los hombros por delante, codos altos. Baja vertical y sube manteniendo el tronco erguido.', ['Codos altos todo el recorrido'], 'Dejar caer los codos y perder la barra hacia delante.'),
  'Sentadilla a cajón': g(
    'Baja con la cadera atrás hasta sentarte en el cajón controlando, haz una breve pausa sin relajar el tronco y sube.',
    ['Sentarse controlado, no dejarse caer', 'Canillas casi verticales abajo'],
    'Relajar la espalda al sentarte o rebotar contra el cajón.',
  ),
  'Sentadilla Zercher': g('Barra en el pliegue de los codos, pegada al abdomen. Baja con el tronco erguido y sube sin soltar los codos.', ['Codos juntos y abdomen firme'], 'Dejar que la barra ruede hacia fuera del cuerpo.'),
  'Sentadilla goblet': g('Mancuerna pegada al pecho con las dos manos. Baja entre las rodillas con el tronco erguido y sube.', ['Codos dentro de las rodillas', 'Talones apoyados'], 'Levantar los talones o redondear la espalda abajo.'),
  'Sentadilla hack': g(
    'Espalda y hombros apoyados en la máquina. Baja controlado hasta un rango cómodo y empuja la plataforma sin bloquear las rodillas de golpe.',
    ['Pies a la anchura de los hombros', 'Mantén la espalda baja pegada al respaldo'],
    'Despegar la cadera del respaldo abajo.',
  ),
  'Belt squat': g(
    'El peso cuelga de un cinturón en la cadera, sin carga sobre la columna. Baja con el tronco erguido y sube empujando la plataforma.',
    ['Buena opción para las piernas con poca carga axial', 'Pies a la anchura de los hombros'],
    'Inclinarse hacia delante en vez de bajar vertical.',
  ),
  'Press banca': g(
    'Acostado, escápulas juntas y abajo. Baja la barra al pecho con los codos a unos 45-60° del cuerpo y empuja.',
    ['Pies firmes en el suelo', 'Muñecas rectas sobre los codos'],
    'Abrir demasiado los codos y perder la posición de los hombros.',
  ),
  'Press banca con pausa larga': g(
    'Baja controlado (unos 2 s), toca el pecho sin hundir el esternón, mantén 1 s sin relajarte y empuja.',
    ['Escápulas juntas y abajo', 'Toca, no apoyes el peso', 'Si sientes dolor agudo en el pectoral, baja la carga o detente'],
    'Rebotar en el pecho o dejar caer el peso en la pausa.',
  ),
  'Press banca Spoto': g('Baja la barra y detenla 1-2 cm sobre el pecho, sin tocarlo. Mantén 1 s y empuja.', ['Control total en la bajada', 'Codos estables'], 'Tocar el pecho o perder la tensión en la pausa.'),
  'Press banca desde pines': g(
    'La barra parte desde pines en el rack, a media altura. Cada repetición empieza desde parado, sin energía de rebote.',
    ['Escápulas juntas y abajo', 'Empuja explosivo pero controlado'],
    'Colocar los pines tan altos que se acorte demasiado el recorrido que quieres trabajar.',
  ),
  'Peso muerto': g(
    'Barra pegada a las espinillas, espalda neutra. Empuja el suelo con las piernas y extiende la cadera. Baja con control.',
    ['Barra pegada al cuerpo durante todo el recorrido', 'Abdomen firme antes de tirar', 'Si el dolor lumbar baja a la pierna, detente'],
    'Tirar con la espalda redondeada o despegar la cadera antes que los hombros.',
  ),
  'Peso muerto rumano': g('Con rodillas ligeramente flexionadas, lleva la cadera atrás y baja la barra pegada a las piernas hasta sentir los isquios. Sube empujando la cadera.', ['Espalda neutra', 'Baja hasta donde mantengas la espalda recta'], 'Redondear la espalda para bajar más.'),
  'Push press': g('Barra a la altura de los hombros. Flexiona un poco las rodillas, extiéndelas con fuerza y empuja la barra por encima de la cabeza.', ['Torso vertical', 'Termina con la barra sobre la cadera, brazos extendidos'], 'Arquear la espalda baja para ayudar al empuje.'),
  'Press militar': g('De pie, barra a la altura de los hombros. Empuja hacia arriba con glúteos y abdomen firmes, sin impulso de piernas.', ['Cabeza hacia delante al pasar la barra', 'Costillas abajo'], 'Arquear la espalda baja.'),
  'Remo Pendlay': g('Tronco paralelo al suelo. Tira la barra desde el suelo al abdomen y bájala hasta apoyarla cada repetición.', ['Espalda neutra y tronco fijo', 'Codos cerca del cuerpo'], 'Balancear el tronco para subir la barra.'),
  Dominadas: g('Cuelga con agarre firme, escápulas hacia abajo. Sube hasta pasar la barbilla y baja controlado.', ['Piensa en llevar los codos a los bolsillos', 'Baja hasta brazos casi extendidos'], 'Balancearse (kipping) en una serie estricta.'),

  /* ---------------- Accesorios ---------------- */
  'Remo en polea baja': g('Sentado, pecho alto. Tira del agarre hacia el abdomen juntando las escápulas y vuelve controlado.', ['Tronco quieto', 'Codos cerca del cuerpo'], 'Balancear el tronco hacia atrás.'),
  'Remo con mancuerna': g('Una mano y rodilla apoyadas en un banco, espalda neutra. Tira de la mancuerna hacia la cadera y bájala controlado.', ['Codo cerca del cuerpo', 'Hombros paralelos al suelo'], 'Rotar el tronco para subir más peso.'),
  'Elevaciones laterales': g('Con mancuernas ligeras, sube los brazos hacia los lados hasta la altura de los hombros y baja lento.', ['Codos ligeramente flexionados', 'Sube liderando con el codo'], 'Usar impulso del tronco.'),
  'Face pull': g('Con polea alta y cuerda, tira hacia la cara abriendo los codos y rotando los hombros hacia afuera. Vuelve controlado.', ['Codos altos', 'Aprieta la espalda alta'], 'Tirar con demasiado peso y echar el tronco atrás.'),
  'Extensión de tríceps en polea': g('Codos pegados al cuerpo. Extiende los brazos hacia abajo y vuelve controlado sin que suban los codos.', ['Solo se mueve el antebrazo'], 'Despegar los codos o inclinarse sobre la barra.'),
  'Jalón al pecho': g('Agarre algo más ancho que los hombros. Tira de la barra hacia la parte alta del pecho llevando los codos abajo.', ['Pecho alto', 'Sin balancear'], 'Echarse hacia atrás para tirar con el tronco.'),
  'Curl femoral': g('En la máquina, flexiona las rodillas llevando el talón hacia los glúteos y vuelve lento.', ['Cadera pegada al asiento', 'Bajada de unos 2-3 s'], 'Despegar la cadera para ayudarse.'),
  'Hip thrust': g('Espalda alta apoyada en un banco, barra sobre la cadera. Empuja con los glúteos hasta alinear tronco y muslos y baja controlado.', ['Mentón hacia el pecho', 'Apretar glúteos arriba, sin arquear la lumbar'], 'Arquear la espalda baja para subir más.'),
  'Curl con barra': g('De pie, codos pegados. Sube la barra flexionando los codos y baja lento. Usa barra Z si molesta la muñeca.', ['Sin balanceo', 'Bajada de unos 3 s'], 'Balancear el tronco.'),
  Plancha: g('Apoyo en antebrazos o manos, cuerpo en línea. Aprieta abdomen y glúteos y mantén el tiempo indicado.', ['Costillas abajo', 'Empuja el suelo con los antebrazos'], 'Hundir la lumbar o subir la cadera.'),
  'Rueda abdominal': g('De rodillas, rueda hacia delante con abdomen firme y vuelve sin arquear la espalda.', ['Rango corto al empezar'], 'Dejar caer la lumbar al extenderse.'),
  'Elevación de piernas colgado': g('Colgado de la barra, sube las piernas (rectas o con rodillas flexionadas) enrollando la pelvis hacia arriba y baja sin balancearte.', ['La pelvis se enrolla, no solo suben las piernas', 'Hombros activos, no colgado flojo'], 'Balancearse para subir las piernas.'),
  'Plancha lateral': g('Apoyo en un antebrazo y el borde del pie, cuerpo en línea recta de cabeza a talones. Mantén el tiempo indicado y cambia de lado.', ['Cadera alta, sin hundirla', 'Codo bajo el hombro'], 'Dejar caer la cadera o rotar el tronco hacia el suelo.'),
  'Plancha Copenhague': g('Plancha lateral con la pierna de arriba apoyada en un banco (por la rodilla o el pie) y la de abajo libre. Mantén o sube y baja la cadera.', ['Empieza con apoyo en la rodilla', 'Aprieta la pierna de arriba contra el banco'], 'Progresar demasiado rápido: carga mucho los aductores.'),
  'Hollow hold': g('Boca arriba, lumbar pegada al suelo, brazos y piernas extendidos y despegados del suelo formando una "banana". Mantén.', ['La lumbar no se despega', 'Si cuesta, flexiona las rodillas o acerca los brazos'], 'Arquear la espalda para bajar más las piernas.'),
  'Dead bug': g('Boca arriba con brazos al techo y rodillas a 90°. Extiende un brazo y la pierna contraria sin despegar la lumbar y vuelve. Alterna.', ['Exhala al extender', 'Lento y controlado'], 'Despegar la lumbar del suelo al extender.'),
  'Dragon flag': g('Acostado en un banco y agarrado detrás de la cabeza, eleva el cuerpo recto apoyado sobre la espalda alta y bájalo lento sin doblar la cadera.', ['Cuerpo rígido como una tabla', 'Empieza con rodillas flexionadas o solo la bajada'], 'Doblar la cadera o arquear la lumbar al bajar.'),
  'L-sit': g('Apoyado en paralelas, el suelo o barras, con brazos rectos, eleva las piernas extendidas hasta formar una L y mantén.', ['Hombros hacia abajo, lejos de las orejas', 'Progresa con rodillas flexionadas'], 'Hundir los hombros o doblar los codos.'),
  'Pallof press': g('De lado a una polea a la altura del pecho, lleva el agarre al esternón y empuja los brazos al frente sin dejar que el tronco rote. Vuelve y repite.', ['El trabajo es resistir la rotación', 'Pies a la anchura de los hombros, glúteos firmes'], 'Girar el tronco hacia la polea.'),
  'Leñador en polea': g('Con la polea alta o baja a un lado, tira en diagonal cruzando el cuerpo con los brazos casi rectos, girando desde la cadera y el tronco. Vuelve controlado.', ['La fuerza sale de cadera y tronco, no de los brazos', 'Pies firmes'], 'Tirar solo con los brazos o con demasiado peso.'),
  'Crunch en polea': g('De rodillas frente a la polea alta con la cuerda junto a la cabeza, enrolla el tronco llevando los codos hacia los muslos. Vuelve lento.', ['La cadera no se mueve', 'Piensa en acercar costillas y pelvis'], 'Tirar con los brazos o sentarse sobre los talones.'),
  'Paseo del granjero': g('Una carga pesada en cada mano, camina erguido con pasos cortos y firmes la distancia o el tiempo indicado. Las reps cuentan como metros.', ['Hombros atrás y abajo', 'Abdomen firme, no te balancees'], 'Encorvarse o dejar que las cargas golpeen las piernas.'),
  'Paseo de maleta': g('Una carga en una sola mano, camina sin inclinarte hacia ningún lado. Cambia de mano. Las reps cuentan como metros.', ['Hombros nivelados', 'El oblicuo contrario trabaja para mantenerte recto'], 'Inclinarse hacia el lado de la carga.'),
  'Paseo overhead unilateral': g('Una kettlebell o mancuerna sobre la cabeza con el brazo bloqueado, camina erguido. Cambia de lado. Las reps cuentan como metros.', ['Bíceps junto a la oreja', 'Costillas abajo, sin arquear la lumbar'], 'Arquear la espalda o dejar que el brazo se vaya hacia delante.'),
  'Hiperextensión lumbar': g('En el banco romano (45° o 90°) con la cadera apoyada, baja el tronco controlado y sube hasta alinearlo con las piernas, extendiendo la espalda baja.', ['Sube hasta quedar en línea, no más', 'Puedes abrazar un disco para cargar', 'Ritmo controlado, sin tirones'], 'Hiperextender la lumbar arriba o subir con impulso.'),
  'Hiperextensión de glúteo': g('En el banco romano, pies algo abiertos y espalda alta redondeada. Baja y sube empujando con los glúteos desde la cadera.', ['Mentón al pecho, espalda alta redondeada', 'Aprieta glúteos arriba'], 'Convertirlo en una extensión lumbar arqueando la espalda.'),
  'Hiperextensión inversa': g('Tronco apoyado en la máquina o un banco alto, piernas colgando. Elévalas con los glúteos hasta alinearlas con el tronco y bájalas controlado.', ['Sin balanceo excesivo', 'Aprieta glúteos arriba'], 'Usar el impulso del péndulo en vez de los glúteos.'),
  'Pino contra la pared': g('Sube al pino con el abdomen mirando a la pared (o la espalda, si empiezas) y mantén con los brazos bloqueados y el cuerpo en línea.', ['Empuja el suelo, hombros hacia las orejas', 'Costillas abajo, glúteos firmes'], 'Doblar los codos o arquear demasiado la espalda.'),
  'Caminata de manos (handstand walk)': g('Desde el pino, avanza moviendo una mano a la vez con pasos cortos y el cuerpo apilado sobre los hombros. Las reps cuentan como metros.', ['Primero domina el pino contra la pared', 'Pasos cortos, mirada entre las manos', 'Aprende a salir del pino de forma segura antes'], 'Dejar que los pies se vayan demasiado adelante y perder el equilibrio.'),
  'Paseo overhead con barra': g('Barra bloqueada sobre la cabeza con agarre de press, camina erguido con pasos cortos. Las reps cuentan como metros.', ['Bíceps junto a las orejas, barra sobre la mitad del pie', 'Costillas abajo y glúteos firmes'], 'Arquear la lumbar o dejar que la barra se vaya hacia delante.'),
  'Paseo overhead con mancuernas': g('Una mancuerna o kettlebell en cada mano, bloqueadas sobre la cabeza. Camina erguido. Las reps cuentan como metros.', ['Brazos rectos, sin flexionar los codos', 'Costillas abajo'], 'Arquear la espalda para sostener el peso.'),
  'Paseo en rack frontal': g('Barra o dos kettlebells apoyadas en los hombros por delante (posición de sentadilla frontal). Camina erguido. Las reps cuentan como metros.', ['Codos altos', 'Respira sin perder la tensión del abdomen'], 'Dejar caer los codos y encorvarse.'),
  'Paseo Zercher': g('Barra en el pliegue de los codos pegada al abdomen. Camina erguido con pasos cortos. Las reps cuentan como metros.', ['Usa una almohadilla si molestan los codos', 'Abdomen firme'], 'Redondear la espalda alta.'),
  'Levantamiento turco (Turkish get-up)': g('Acostado con la kettlebell sobre el pecho y el brazo bloqueado al techo, ponte de pie paso a paso sin dejar de mirarla y vuelve al suelo en el orden inverso.', ['Brazo siempre vertical y bloqueado', 'Aprende primero sin peso o con un zapato encima del puño'], 'Apurar las fases y perder la vertical del brazo.'),
  'Paseo del oso': g('A cuatro apoyos con las rodillas a unos centímetros del suelo, avanza moviendo mano y pie contrarios. Las reps cuentan como metros.', ['Espalda plana, cadera baja', 'Pasos cortos'], 'Subir la cadera o balancearla.'),
  'Curl con mancuernas': g('De pie, codos pegados. Sube las mancuernas girando las palmas hacia arriba y baja lento, a la vez o alternando.', ['Sin balanceo', 'Bajada de 2-3 s'], 'Adelantar los codos o balancear el tronco.'),
  'Curl martillo': g('Agarre neutro (palmas enfrentadas). Sube las mancuernas flexionando los codos y baja lento.', ['Trabaja también braquial y antebrazo', 'Codos quietos'], 'Balancear para subir más peso.'),
  'Curl inclinado con mancuernas': g('Sentado en un banco a 45-60° con los brazos colgando atrás, sube las mancuernas sin adelantar los codos y baja lento.', ['Estiramiento del bíceps abajo', 'Peso moderado'], 'Despegar los hombros del respaldo.'),
  'Curl predicador': g('Brazos apoyados en el banco Scott. Sube la barra o mancuerna y baja controlado hasta casi extender.', ['Bajada lenta', 'No bloquees de golpe abajo'], 'Dejar caer el peso abajo: carga el tendón del bíceps.'),
  'Curl en polea': g('Frente a la polea baja con barra o cuerda, sube flexionando los codos y baja lento. Variante: de espaldas a la polea (bayesiano).', ['Tensión constante', 'Codos quietos'], 'Echar el tronco atrás.'),
  'Curl con barra Z': g('Como el curl con barra, pero con barra Z: las muñecas quedan algo giradas y molestan menos.', ['Codos pegados', 'Bajada de 2-3 s'], 'Balancear el tronco.'),
  'Curl concentrado': g('Sentado, codo apoyado en la cara interna del muslo. Sube la mancuerna y baja lento. Cambia de brazo.', ['Aprieta arriba 1 s'], 'Mover el hombro para ayudar.'),
  'Curl araña': g('Pecho apoyado en un banco inclinado, brazos colgando vertical. Sube las mancuernas y baja lento.', ['Contracción fuerte arriba'], 'Usar impulso del tronco.'),
  'Curl invertido': g('Agarre prono (palmas hacia abajo) con barra Z o recta. Sube y baja lento. Trabaja braquiorradial y antebrazo.', ['Muñecas rectas', 'Peso más bajo que el curl normal'], 'Doblar las muñecas.'),
  'Extensión de tríceps sobre la cabeza con mancuerna': g('Mancuerna con ambas manos sobre la cabeza. Bájala detrás de la nuca flexionando los codos y extiende.', ['Codos apuntando al frente', 'Gran estiramiento de la cabeza larga'], 'Abrir mucho los codos o arquear la lumbar.'),
  'Extensión de tríceps sobre la cabeza en polea': g('De espaldas a la polea con la cuerda detrás de la cabeza, extiende los brazos hacia delante y arriba y vuelve controlado.', ['Codos fijos', 'Tronco algo inclinado y firme'], 'Mover los hombros en vez de solo los codos.'),
  'Extensión de tríceps unilateral en polea': g('Un brazo a la vez con agarre o sin él. Codo pegado al cuerpo, extiende hacia abajo y vuelve lento.', ['Solo se mueve el antebrazo'], 'Inclinarse sobre el cable.'),
  'Patada de tríceps': g('Tronco inclinado y brazo pegado al cuerpo, paralelo al suelo. Extiende el codo hacia atrás y vuelve lento.', ['Brazo quieto', 'Aprieta 1 s arriba'], 'Balancear el brazo.'),
  'JM press': g('Mezcla de press cerrado y press francés: baja la barra hacia el mentón o la parte alta del pecho flexionando los codos hacia delante y empuja.', ['Usa barra Z o Smith si molestan las muñecas', 'Peso moderado y controlado'], 'Abrir los codos y convertirlo en un press de banca.'),
  'Press francés con mancuernas': g('Acostado con una mancuerna en cada mano y agarre neutro, baja hacia los lados de la cabeza flexionando los codos y extiende.', ['Codos apuntando al techo'], 'Abrir los codos hacia fuera.'),
  'Fondos en banco': g('Manos en un banco detrás de ti, piernas al frente. Baja flexionando los codos hasta unos 90° y sube.', ['Espalda cerca del banco', 'Rango sin molestia en el hombro'], 'Bajar demasiado y forzar la parte delantera del hombro.'),
  'Flexiones diamante': g('Flexiones con las manos juntas bajo el pecho formando un rombo. Baja con los codos pegados y empuja.', ['Cuerpo en línea'], 'Abrir los codos o hundir la cadera.'),
  'Remo con apoyo en pecho': g('Pecho apoyado en un banco inclinado o máquina. Tira de los agarres llevando los codos atrás y junta las escápulas.', ['Sin carga en la espalda baja', 'Pausa breve con las escápulas juntas'], 'Despegar el pecho del apoyo para ayudarse.'),
  'Remo Seal': g('Acostado boca abajo en un banco alto, tira de la barra hacia el banco y baja hasta estirar los brazos.', ['Cero impulso: solo espalda', 'Pausa arriba'], 'Despegar el pecho del banco.'),
  'Remo en T': g('Barra anclada en un extremo, agarre en el otro. Con el tronco inclinado y la espalda neutra, tira hacia el abdomen.', ['Espalda neutra todo el rato', 'Codos cerca del cuerpo'], 'Levantar el tronco para mover más peso.'),
  'Remo Kroc': g('Remo con mancuerna pesado y a altas repeticiones (15-25), con algo de impulso controlado del tronco.', ['Agarre fuerte, usa straps si hace falta', 'Espalda neutra'], 'Perder la espalda neutra por buscar más peso.'),
  'Remo en máquina': g('Sentado con el pecho apoyado, tira de los agarres llevando los codos atrás y vuelve controlado.', ['Escápulas atrás al final'], 'Encoger los hombros al tirar.'),
  'Remo invertido': g('Colgado bajo una barra o anillas con el cuerpo recto, tira llevando el pecho a la barra y baja controlado.', ['Cuerpo en línea, glúteos firmes', 'Más horizontal = más difícil'], 'Dejar caer la cadera.'),
  'Remo Yates': g('Remo con barra con agarre supino y el tronco más erguido (unos 30°), tirando hacia el abdomen bajo.', ['Codos pegados al cuerpo'], 'Usar demasiado impulso de cadera.'),
  'Remo unilateral en polea': g('Un brazo a la vez en polea baja o media. Tira llevando el codo atrás y vuelve estirando la espalda.', ['Permite algo de rotación al final', 'Tronco estable'], 'Girar el tronco en vez de tirar con la espalda.'),
  'Remo Meadows': g('De lado a una barra anclada (landmine), agarra el extremo con una mano y tira con el codo hacia arriba y atrás.', ['Pie adelantado del lado contrario', 'Espalda neutra'], 'Redondear la espalda.'),
  'Pullover en polea': g('Frente a la polea alta con brazos casi rectos, lleva la barra o cuerda hasta los muslos usando los dorsales y vuelve controlado.', ['Brazos casi rectos todo el rato', 'Tronco algo inclinado'], 'Flexionar los codos y convertirlo en un press de tríceps.'),
  'Superman': g('Boca abajo con brazos estirados al frente, eleva a la vez brazos, pecho y piernas unos centímetros y mantén 1-3 s.', ['Mirada al suelo, cuello neutro', 'Elevación pequeña'], 'Hiperextender el cuello o subir con impulso.'),
  'Extensión lumbar en máquina': g('Sentado en la máquina con el respaldo en la espalda alta, empuja hacia atrás extendiendo la espalda y vuelve lento.', ['Rango cómodo', 'Peso moderado'], 'Hiperextender al final del recorrido.'),
  'Hiperextensión isométrica': g('En el banco romano, sube hasta quedar en línea con las piernas y mantén la posición el tiempo indicado (las reps cuentan como segundos).', ['Cuerpo en línea, sin arquear', 'Puedes abrazar un disco'], 'Dejar caer el tronco o arquearse para aguantar.'),
  'Buenos días sentado': g('Sentado en un banco con la barra en la espalda, inclina el tronco hacia delante con la espalda neutra y vuelve.', ['Rango controlado', 'Peso ligero o moderado'], 'Redondear la espalda.'),
  'Jefferson curl': g('De pie sobre un cajón con peso ligero, enrolla la columna vértebra a vértebra hacia abajo y vuelve desenrollando lento.', ['Muy ligero y lento', 'Es movilidad: progresa poco a poco'], 'Usar demasiado peso o hacerlo rápido.'),
  'Puente de glúteo': g('Boca arriba con rodillas flexionadas, empuja con los talones y eleva la cadera hasta alinear tronco y muslos. Baja controlado.', ['Aprieta glúteos arriba', 'Costillas abajo'], 'Arquear la lumbar en vez de extender la cadera.'),
  'Sentadilla Anderson': g('La barra parte apoyada en los pines a la altura del punto más bajo. Colócate debajo, tensa todo y sube desde parado, sin rebote. Baja y apoya en los pines en cada rep.', ['Ajusta los pines a tu punto débil', 'Tensa el tronco antes de empujar'], 'Empujar sin tensar y perder la posición al despegar.'),
  'Sentadilla frontal con pausa': g('Sentadilla frontal con 1-2 s de pausa abajo manteniendo los codos altos, y subida sin rebote.', ['Codos altos durante la pausa', 'Tronco erguido'], 'Dejar caer los codos en la pausa.'),
  'Sentadilla con barra arqueada (camber)': g('La barra arqueada cuelga el peso por debajo de los hombros y oscila: obliga a estabilizar más el tronco. Baja y sube como en la sentadilla normal.', ['Manos más bajas y cómodas para los hombros', 'Controla la oscilación de los discos'], 'Bajar rápido y dejar que el peso balancee.'),
  'Sentadilla Hatfield': g('Con safety bar y las manos apoyadas en el rack o unas asas, baja y sube. Las manos dan equilibrio, no tiran del peso.', ['Permite cargar las piernas con menos exigencia del tronco', 'Mantén el tronco firme igual'], 'Tirar con los brazos para subir.'),
  'Sentadilla con pausa a media altura': g('Durante la subida (o la bajada) haz una pausa de 1-2 s en tu punto débil, normalmente unos centímetros sobre paralelo, y termina la rep.', ['Pausa donde se te frena la barra', 'Sin perder la inclinación del tronco'], 'Inclinarse hacia delante en la pausa.'),
  'Sentadilla isométrica en pines': g('Barra debajo de pines fijos a la altura de tu punto débil: empuja contra ellos con máxima fuerza 3-6 s. Las reps cuentan como segundos.', ['Posición idéntica a tu sentadilla', 'Empuja de verdad, sin ir al fallo de forma brusca'], 'Usarla con mala posición: entrena la técnica equivocada.'),
  'Sentadilla landmine': g('Extremo de la barra anclada sujeto a la altura del pecho con ambas manos. Baja con el tronco erguido y sube.', ['Buena para aprender la posición', 'Codos dentro de las rodillas'], 'Inclinarse hacia la barra.'),
  'Sentadilla frontal con kettlebells': g('Dos kettlebells en posición de rack sobre los antebrazos. Baja y sube con el tronco erguido.', ['Codos cerca del cuerpo', 'Abdomen firme'], 'Dejar caer el pecho.'),
  'Sentadilla sumo con mancuerna': g('Pies bien abiertos y puntas hacia fuera, mancuerna colgando entre las piernas. Baja vertical y sube.', ['Rodillas hacia fuera', 'Tronco erguido'], 'Dejar que las rodillas se cierren.'),
  'Sentadilla sissy': g('Talones elevados o pies sujetos, inclina el cuerpo hacia atrás llevando las rodillas al frente y baja manteniendo la línea rodilla-cadera-hombro. Sube.', ['Agárrate de un apoyo al principio', 'Rango progresivo'], 'Doblar la cadera y convertirla en sentadilla normal.'),
  'Sentadilla española': g('Banda gruesa anclada detrás de las rodillas. Échate hacia atrás con las canillas verticales y baja manteniendo la tensión de la banda.', ['Muy amable con la rodilla', 'Canillas verticales'], 'Avanzar las rodillas y perder la tensión de la banda.'),
  'Sentadilla con agarre cruzado': g('Sentadilla frontal con los brazos cruzados sobre la barra en vez del rack olímpico. Útil si molestan las muñecas.', ['Codos altos y paralelos al suelo'], 'Dejar caer los codos y que la barra ruede.'),
  'Press banca con pies en alto': g('Press banca con los pies sobre el banco o en el aire: sin impulso de piernas y con menos arco. Más trabajo de pecho y estabilidad.', ['Escápulas juntas igual', 'Peso algo menor que en banca normal'], 'Perder la posición de los hombros sin el apoyo de las piernas.'),
  'Press banca tempo': g('Bajada lenta y controlada (3-5 s), toque suave y subida firme. Mejora el control de la trayectoria.', ['Misma trayectoria en cada rep'], 'Acelerar la bajada al cansarse.'),
  'Press banca 1¼': g('Baja al pecho, sube un cuarto del recorrido, vuelve a bajar al pecho y luego completa la rep. Más tiempo en la parte baja.', ['Control en ambas bajadas'], 'Rebotar en el pecho.'),
  'Press banca isométrico en pines': g('Barra contra pines fijos a la altura de tu punto débil: empuja con máxima fuerza 3-6 s. Las reps cuentan como segundos.', ['Posición idéntica a tu banca'], 'Hacerla con mala técnica.'),
  'Press banca con barra multiagarre (suiza)': g('Barra con agarres neutros: los codos quedan más pegados y los hombros y el bíceps sufren menos. Baja al pecho y empuja.', ['Buena alternativa si molesta el hombro o el tendón del bíceps'], 'Abrir los codos como en la banca normal.'),
  'Press banca con barra arqueada': g('La barra curva permite bajar más allá del pecho: mayor estiramiento. Úsala con peso moderado y rango que tolere el hombro.', ['Peso bastante menor que tu banca', 'Rango progresivo'], 'Ir al rango máximo con peso desde el primer día.'),
  'Press banca con banda inversa': g('Bandas colgando del rack descargan peso abajo: el pecho recibe menos carga y la barra pesa más arriba. Útil para sobrecargar el bloqueo.', ['El peso real abajo es menor que el de la barra'], 'Bajar sin control confiando en la banda.'),
  'Press banca agarre inverso': g('Agarre supino algo más ancho que los hombros. Baja la barra a la parte baja del pecho y empuja. Siempre con observador.', ['Muñecas firmes', 'Usa observador: la barra es menos estable'], 'Hacerla sola y con peso alto.'),
  'Press inclinado bajo (15-30°)': g('Banco a 15-30°, entre la banca plana y la inclinada. Baja a la parte alta del pecho y empuja.', ['Escápulas juntas', 'Codos a 45-60°'], 'Banco demasiado inclinado: pasa a ser un press de hombro.'),
  'Press de suelo con mancuernas': g('Acostado en el suelo, baja las mancuernas hasta que los tríceps toquen el suelo, pausa breve y empuja.', ['Agarre neutro si molesta el hombro'], 'Rebotar los codos en el suelo.'),
  'Press en máquina convergente': g('Sentado con la espalda apoyada, empuja los agarres que convergen hacia el centro y vuelve controlado.', ['Buena opción para volumen con poco riesgo', 'Escápulas atrás'], 'Despegar los hombros del respaldo.'),
  'Press banca en Smith': g('Press banca en la máquina Smith: trayectoria guiada, útil para trabajar al fallo con más seguridad.', ['Ajusta el banco para tocar la parte media del pecho'], 'Colocar mal el banco y forzar el hombro.'),
  'Peso muerto Zercher': g('Desde el suelo (o bloques bajos), sube la barra a los muslos, apóyala en el pliegue de los codos y ponte de pie con ella pegada al abdomen.', ['Empieza desde bloques o pines', 'Usa una almohadilla en los codos'], 'Redondear la espalda baja al levantar.'),
  'Buenos días Zercher': g('Barra en el pliegue de los codos. Inclina el tronco hacia delante con la cadera atrás y la espalda neutra, y vuelve.', ['Peso ligero', 'Espalda neutra'], 'Redondear la espalda alta y la baja.'),
  'Zancada Zercher': g('Barra en posición Zercher, da un paso al frente y baja la rodilla de atrás hacia el suelo. Vuelve y alterna.', ['Tronco erguido', 'Paso amplio y estable'], 'Dejar caer el tronco hacia delante.'),
  'Sentadilla búlgara Zercher': g('Pie de atrás en un banco y barra en el pliegue de los codos. Baja con el tronco erguido y sube. Cambia de pierna.', ['Peso moderado', 'Equilibrio antes que carga'], 'Perder el equilibrio por usar demasiado peso.'),
  'Sentadilla Zercher desde pines': g('La barra parte en pines a la altura del pliegue de los codos en cuclillas. Encájala y ponte de pie; bájala de nuevo a los pines.', ['Tensa el tronco antes de subir', 'Almohadilla en los codos'], 'Subir sin haber encajado bien la barra.'),
  'Isométrico Zercher': g('De pie con la barra en posición Zercher, mantenla el tiempo indicado con el tronco erguido. Las reps cuentan como segundos.', ['Abdomen firme', 'Hombros atrás'], 'Encorvarse al cansarse.'),
  'Peso muerto sumo con déficit': g('Peso muerto sumo de pie sobre una plataforma de 2-5 cm. Alarga el recorrido y refuerza el despegue.', ['Déficit pequeño: la posición no debe cambiar', 'Rodillas hacia fuera'], 'Usar tanto déficit que la espalda se redondea.'),
  'Peso muerto sumo con pausa': g('Sumo con una pausa de 1-2 s justo después de despegar (o bajo la rodilla), sin perder la posición, y termina la rep.', ['Cadera y hombros suben a la vez'], 'Que la cadera suba primero en la pausa.'),
  'Peso muerto sumo desde bloques': g('Sumo con los discos sobre bloques: recorrido más corto para sobrecargar el bloqueo.', ['Misma técnica que desde el suelo'], 'Convertirlo en un tirón de espalda sin piernas.'),
  'Peso muerto con déficit agarre de arrancada': g('Agarre ancho de arrancada y de pie sobre una plataforma. Recorrido muy largo: mucho trabajo de espalda alta y piernas.', ['Peso bastante menor que tu peso muerto', 'Espalda neutra al despegar'], 'Redondear la espalda por la posición tan baja.'),
  'Peso muerto con pausa bajo la rodilla': g('Despega y pausa 1-2 s unos centímetros bajo la rodilla, con la barra pegada y los hombros sobre ella, y termina la rep.', ['Barra pegada a las piernas', 'Dorsales activos'], 'Dejar que la barra se separe de las piernas en la pausa.'),
  'Peso muerto tempo': g('Sube normal y baja lento (3-5 s) controlando la trayectoria, o sube lento desde el suelo hasta la rodilla.', ['Peso moderado', 'Misma trayectoria que al subir'], 'Perder la espalda neutra al bajar lento.'),
  'Peso muerto con parada': g('Cada rep empieza parada en el suelo: suelta la tensión, vuelve a colocarte y tira. Sin rebote entre reps.', ['Reajusta la posición en cada rep'], 'Rebotar los discos en el suelo.'),
  'Peso muerto isométrico en pines': g('Barra contra pines fijos a la altura de tu punto débil: tira con máxima fuerza 3-6 s. Las reps cuentan como segundos.', ['Posición idéntica a tu peso muerto'], 'Hacerla con la espalda redondeada.'),
  'Peso muerto rumano con pausa': g('Peso muerto rumano con 1-2 s de pausa abajo, con los isquios estirados y la espalda neutra.', ['Cadera atrás', 'Barra pegada a las piernas'], 'Redondear la espalda en la pausa.'),
  'Peso muerto rumano con déficit': g('Peso muerto rumano de pie sobre una plataforma: más recorrido y estiramiento de isquios.', ['Solo baja hasta donde la espalda sigue neutra'], 'Bajar más de lo que permite la movilidad.'),
  'Peso muerto con kettlebell': g('Kettlebell entre los pies, cadera atrás y espalda neutra. Agárrala y ponte de pie empujando el suelo.', ['Ideal para aprender el patrón de bisagra'], 'Redondear la espalda o hacer sentadilla en vez de bisagra.'),
  'Peso muerto con banda inversa': g('Bandas ancladas arriba ayudan en el despegue y la ayuda baja al subir: se sobrecarga el bloqueo.', ['El peso real abajo es menor que el de la barra'], 'Bajar sin control.'),
  'Peso muerto con barra hexagonal agarre alto': g('Barra hexagonal usando las asas altas: recorrido más corto y posición más erguida. Buena para cargar pesado con menos estrés lumbar.', ['Hombros sobre las asas', 'Empuja el suelo con las piernas'], 'Redondear la espalda por confiarse con la posición alta.'),
  'Salto al cajón sentado': g('Sentado en un banco, salta desde parado hacia un cajón sin impulso previo. Desarrolla potencia desde cero.', ['Aterriza suave y en sentadilla alta', 'Baja del cajón caminando'], 'Balancear el tronco para ganar impulso.'),
  'Sentadilla con salto con mancuernas': g('Mancuernas ligeras a los costados (10-20 % del peso corporal), baja a un cuarto de sentadilla y salta lo más alto posible.', ['Carga ligera: prima la velocidad', 'Aterriza suave'], 'Usar demasiado peso y saltar lento.'),
  'Sentadilla con salto con barra': g('Barra ligera en la espalda (20-30 % de tu sentadilla), baja un cuarto y salta. Aterriza con las rodillas flexionadas.', ['Mantén la barra pegada a la espalda', 'Carga ligera'], 'Aterrizar con las piernas rectas.'),
  'Salto a una pierna': g('Salta hacia arriba o adelante con una sola pierna y aterriza estable sobre la misma, manteniendo 2 s. Cambia de pierna.', ['Rodilla alineada con el pie al aterrizar'], 'Dejar que la rodilla se vaya hacia dentro.'),
  'Pogos (saltos de tobillo)': g('Saltos cortos y rápidos con las rodillas casi rectas, rebotando con los tobillos y tocando el suelo el menor tiempo posible.', ['Contacto con el suelo muy breve', 'Tobillos rígidos'], 'Doblar mucho las rodillas.'),
  'Salto en profundidad al cajón': g('Déjate caer desde un cajón bajo y, al tocar el suelo, salta de inmediato a otro cajón.', ['Cajón de caída bajo (30-45 cm)', 'Contacto rápido'], 'Usar un cajón de caída demasiado alto.'),
  'Caída desde cajón (drop landing)': g('Bájate de un cajón y aterriza amortiguando en una sentadilla parcial estable, sin saltar. Enseña a absorber impactos.', ['Aterriza en silencio', 'Rodillas alineadas'], 'Aterrizar rígido o con las rodillas hacia dentro.'),
  'Saltos laterales sobre valla': g('Salta de lado a lado sobre una valla o línea con los dos pies juntos, encadenando saltos.', ['Contacto breve', 'Tronco estable'], 'Perder el ritmo y aterrizar pesado.'),
  'Triple salto': g('Tres saltos de longitud encadenados (pies juntos o alternando) buscando la máxima distancia total.', ['Encadena sin pausas'], 'Detenerse entre saltos.'),
  'Salto con cuerda': g('Saltos con cuerda manteniendo el ritmo con los tobillos. Las reps pueden ser saltos o segundos.', ['Muñecas giran la cuerda, no los brazos', 'Saltos bajos'], 'Saltar demasiado alto o aterrizar en talones.'),
  'Lanzamiento de balón medicinal por encima de la cabeza': g('Con el balón sobre la cabeza, llévalo atrás y lánzalo hacia delante con fuerza usando todo el cuerpo.', ['El impulso nace en las piernas y el abdomen'], 'Lanzar solo con los brazos.'),
  'Lanzamiento rotacional de balón medicinal': g('De lado a una pared, gira la cadera y lanza el balón con fuerza contra la pared. Recibe y repite. Cambia de lado.', ['La rotación empieza en la cadera'], 'Girar solo con los brazos.'),
  'Paseo overhead con disco': g('Un disco sostenido con ambas manos sobre la cabeza, brazos bloqueados. Camina erguido. Las reps cuentan como metros.', ['Costillas abajo', 'Brazos junto a las orejas'], 'Arquear la espalda.'),
  'Paseo overhead agarre de arrancada': g('Barra sobre la cabeza con agarre ancho de arrancada. Camina erguido. Refuerza la estabilidad de hombros para la arrancada. Las reps cuentan como metros.', ['Empuja la barra hacia arriba, hombros activos'], 'Relajar los hombros y dejar caer la barra hacia atrás.'),
  'Paseo overhead bottom-up': g('Kettlebell invertida (base hacia arriba) sobre la cabeza, apretando fuerte el asa. Camina sin que se caiga. Las reps cuentan como metros.', ['Agarre muy firme', 'Peso ligero'], 'Usar demasiado peso.'),
  'Paseo mixto (rack y overhead)': g('Una kettlebell en posición de rack y la otra sobre la cabeza. Camina erguido y cambia de lado. Las reps cuentan como metros.', ['Tronco recto pese a la asimetría'], 'Inclinarse hacia el lado cargado.'),
  'Zancada overhead caminando': g('Barra, disco o mancuerna sobre la cabeza con los brazos bloqueados, avanza dando zancadas. Las reps cuentan como pasos.', ['Brazos verticales', 'Tronco erguido en cada paso'], 'Dejar que el peso se vaya hacia delante.'),
  'Paseo con yugo': g('Yugo cargado sobre la espalda alta como en sentadilla. Camina con pasos cortos y rápidos. Las reps cuentan como metros.', ['Abdomen muy firme', 'Pasos cortos'], 'Dar pasos largos y perder el control.'),
  'Paseo con saco de arena': g('Saco abrazado al pecho (o al hombro). Camina erguido. Las reps cuentan como metros.', ['Abrázalo alto, contra el pecho'], 'Dejar que el saco baje y encorvarse.'),

  /* ---------------- Movilidad y habilidades ---------------- */
  'Círculos de muñeca (CARs)': g('Con el puño cerrado, dibuja el círculo más grande y lento que puedas con la muñeca, sin mover el antebrazo. Cambia de sentido.', ['Lento y controlado', 'Solo dentro de un rango sin dolor']),
  'Balanceo de muñeca en cuadrupedia': g('A cuatro apoyos con las manos en el suelo, desplaza el peso hacia delante y atrás sobre las muñecas. Cambia la dirección de los dedos: al frente, afuera, atrás.', ['Rango cómodo', 'Si hay dolor, apoya sobre los puños o con las manos en un banco']),
  'Estiramiento de flexores y extensores de antebrazo': g('Con el brazo extendido, lleva la mano hacia atrás con ayuda de la otra y mantén 20 s. Luego llévala hacia abajo y mantén otros 20 s.', ['Estiramiento suave, sin dolor agudo']),
  'Puños y dedos abiertos': g('Cierra el puño con fuerza y luego abre la mano con los dedos bien extendidos. Repite rápido y controlado.', ['Activa antebrazos antes de entrenar']),
  'Balanceo atrás en cuadrupedia': g('A cuatro apoyos, lleva la cadera hacia los talones manteniendo la espalda neutra y vuelve.', ['Rango donde la espalda no se redondea']),
  'Bird-dog': g('A cuatro apoyos, estira un brazo y la pierna contraria manteniendo la pelvis y la espalda quietas. Vuelve y cambia de lado.', ['Pelvis sin rotar', 'Pausa de 1-2 s extendido'], 'Arquear la lumbar al subir la pierna.'),
  '90/90 cambios de lado': g('Sentado con ambas rodillas a 90° en el suelo. Rota las caderas para pasar las rodillas al otro lado sin usar las manos si puedes.', ['Espalda alta erguida', 'Rango cómodo']),
  "World's greatest stretch": g('En zancada profunda, apoya la mano del lado de la pierna adelantada, abre el torso hacia ese lado y mira hacia arriba. Vuelve y cambia.', ['Rodilla de atrás sobre un cojín si molesta', 'Respira lento al abrir']),
  'Band pull-apart': g('Con una banda elástica a la altura del pecho y los brazos extendidos, sepárala llevando las manos hacia los lados. Vuelve controlado.', ['Junta las escápulas', 'Sin encoger los hombros']),
  'Círculos de hombro (CARs)': g('Con el brazo al lado, dibuja el círculo más grande y lento posible con el hombro, sin mover el tronco. Cambia de sentido.', ['Controlado, dentro de un rango sin dolor']),
  'Colgado activo en barra': g('Cuelga de la barra y baja las escápulas, alejando las orejas de los hombros, sin doblar los codos. Mantén el tiempo indicado.', ['Hombros activos, no colgar pasivo', 'Agarre firme']),
  'Rotación torácica en cuadrupedia': g('A cuatro apoyos, pasa un brazo por debajo del cuerpo ("thread the needle") y gira el torso. Luego abre ese brazo hacia el techo.', ['La cadera no se mueve', 'Mirada siguiendo la mano']),
  'Estiramiento de flexor de cadera en media rodilla': g('En media rodilla (cojín bajo la rodilla de apoyo), retrae ligeramente la pelvis, aprieta el glúteo y desplaza el cuerpo hacia delante hasta sentir el estiramiento en la cadera.', ['Costillas abajo', 'Sin arquear la lumbar']),
  'Balanceo de rana (frog rock)': g('A cuatro apoyos con las rodillas abiertas y los pies hacia afuera. Lleva la cadera hacia atrás y vuelve, sintiendo el interior de los muslos.', ['Rango cómodo', 'Espalda neutra']),
  'Hollow body': g('Acostado boca arriba, lumbar pegada al suelo, eleva hombros y piernas ligeramente. Mantén sin despegar la espalda baja.', ['Rodillas flexionadas si molesta la lumbar', 'Costillas hacia la pelvis'], 'Dejar que la lumbar se despegue del suelo.'),
  'Curl de muñeca (flexión) con mancuerna': g('Antebrazo apoyado en un banco, palma arriba. Flexiona la muñeca subiendo la mancuerna y baja lento (3 s).', ['Empieza con 2-4 kg', 'Antebrazo quieto']),
  'Extensión de muñeca (curl inverso) con mancuerna': g('Antebrazo apoyado en un banco, palma abajo. Sube la mano extendiendo la muñeca y baja lento (3 s).', ['Empieza con 2-4 kg', 'Sin dolor']),
  'Pronación y supinación con mancuerna': g('Con el codo apoyado y la mancuerna sujeta por un extremo, gira el antebrazo palma arriba y palma abajo de forma lenta.', ['Peso muy ligero', 'Solo gira el antebrazo']),
  'Pike hold': g('En posición de V invertida, caderas altas, brazos y piernas casi rectos. Mantén empujando el suelo con los hombros.', ['Empuja el suelo', 'Costillas hacia dentro']),
  'Parada de manos con pecho a la pared': g('Apoya las manos a 15-20 cm de la pared y sube los pies por la pared hasta quedar con el pecho hacia ella. Mantén cuerpo en línea, empujando el suelo.', ['Glúteos y abdomen apretados', 'Si la muñeca marca más de 3/10, termina el bloque'], 'Arquear la espalda baja y abrir las costillas.'),
};

const BY_NAME = new Map<string, Guide>(Object.entries(GUIDES).map(([k, v]) => [normalizeName(k), v]));

/** Guía integrada para un nombre de ejercicio (sin tildes ni mayúsculas), si existe. */
export function builtInGuide(name: string): Guide | undefined {
  return BY_NAME.get(normalizeName(name));
}

/** Guía para mostrar: la explicación propia del ejercicio manda sobre la integrada. */
export function guideFor(exercise: Pick<Exercise, 'name' | 'howTo'>): Guide | undefined {
  const own = exercise.howTo?.trim();
  if (own) return { how: own };
  return builtInGuide(exercise.name);
}

/** Solo se aceptan enlaces http/https (evita javascript: y similares). */
export function safeUrl(raw: string | undefined): string | undefined {
  const t = raw?.trim();
  if (!t) return undefined;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Enlace a un video: el propio del ejercicio o una búsqueda en YouTube con su nombre. */
export function videoLink(exercise: Pick<Exercise, 'name' | 'videoUrl'>): string {
  return safeUrl(exercise.videoUrl) ?? `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exercise.name} técnica`)}`;
}

/** Búsqueda de imágenes de referencia. */
export function imagesLink(exercise: Pick<Exercise, 'name'>): string {
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${exercise.name} ejercicio`)}`;
}
