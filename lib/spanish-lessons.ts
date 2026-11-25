import {defaultLessons} from './discovery-defaults';
const lessons = [
  {title:'Empieza por un proyecto',body:'RMT es una guía independiente de los proyectos que se construyen en Robinhood Chain. Cualquiera puede explorar las fichas y leer las novedades. Para seguir un proyecto, puedes crear una cuenta de RMT con Google o correo electrónico. No necesitas una billetera ni una cuenta de X.'},
  {title:'Tu cuenta de inversión sigue aparte',body:'La aplicación de inversión de Robinhood es donde administras tu cuenta de corretaje. Robinhood Chain es una red pública donde distintos equipos crean aplicaciones y registran transacciones. Explorar RMT no conecta tu cuenta de corretaje ni modifica tu cartera de inversiones. Robinhood no opera RMT.'},
  {title:'Para qué sirve una billetera',body:'Una billetera te permite controlar una dirección en la cadena de bloques y aprobar acciones desde ella. Robinhood Wallet es una aplicación separada en la que tú controlas las claves. Si un proyecto te pide conectar una billetera, puedes salir de esa página y seguir explorando RMT.'},
  {title:'Aplicaciones y coleccionables digitales',body:'Una aplicación en la cadena de bloques puede consultar un registro público compartido. Por ejemplo, un juego puede verificar si tu dirección tiene un coleccionable. Un NFT es un token con un identificador propio, a veces vinculado a una obra de arte o a un objeto. Quien lo crea define los derechos asociados.'},
  {title:'Revisa antes de aprobar',body:'Quien obtenga la frase de recuperación o la clave privada de tu billetera puede controlarla. Mantén ambas en privado. Revisa bien las direcciones web, sobre todo si el enlace llegó en un mensaje directo. Lee cada solicitud de la billetera y cancela si algo no te queda claro. Una transacción puede tener un costo y ser irreversible.'},
];

export function translateLesson(lesson: {title:string;body:string}) {
  const i=defaultLessons.findIndex(x=>x.title===lesson.title&&x.body===lesson.body);
  return i<0 ? {...lesson, original:true} : {...lessons[i],original:false};
}
