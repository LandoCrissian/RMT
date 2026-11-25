import type {CalendarEvent,EventFields} from './calendar';
import type {Project} from './catalog';

type EditorialEvent=EventFields & {id:string;projectId:string;sourceUrl:string;es:{title:string;description:string;access:string}};
const day=Date.parse('2026-11-25T18:00:00Z');
const mutant='https://opensea.io/collection/officialmutantape';
const hero='/projects/suited-apes-official-hero.webp';
const projectId='suited-apes';
export const editorialEvents:ReadonlyArray<EditorialEvent>=[
  {
    id:'afc-friday-night-fight-009',projectId,
    title:'AFC Friday Night Fight 009',
    description:'Ape Fight Club’s ninth Friday Night Fight. See the official Fighter HQ for the live lounge, entry status and fight card.',
    startsAt:Date.parse('2026-11-28T02:00:00Z'),endsAt:null,typeId:'gaming',artwork:hero,
    destination:'https://fightclub.suitedapes.com/',sourceUrl:'https://fightclub.suitedapes.com/',
    access:'Fighter entry uses the project’s wallet-connected Fighter HQ.',
    es:{title:'AFC Friday Night Fight 009',description:'La novena edición de Friday Night Fight de Ape Fight Club. Consulta Fighter HQ para ver la sala en directo, el estado de las inscripciones y la cartelera.',access:'La inscripción de luchadores se gestiona en Fighter HQ y requiere conectar una cartera.'},
  },
  {
    id:'suited-apes-mutant-snapshot',projectId,
    title:'Mutant Mint holder snapshot',
    description:'Suited Ape Society will take its final holder snapshot on Sunday, November 29 at 11:59 p.m. Pacific. The snapshot determines eligibility for the separate Mutant Broker Apes mint.',
    startsAt:Date.parse('2026-11-30T07:59:00Z'),endsAt:null,typeId:'milestone',artwork:hero,
    destination:mutant,sourceUrl:'https://x.com/TheSuitedApes/status/2123384257410150570',
    access:'The project announced one mint allocation per eligible original Suited Ape at the snapshot.',
    es:{title:'Registro de titulares para Mutant Mint',description:'Suited Ape Society registrará a sus titulares el domingo 29 de noviembre a las 11:59 p. m. del Pacífico. Este registro determina quién puede participar en la acuñación posterior de Mutant Broker Apes.',access:'El proyecto anunció una plaza de acuñación por cada Suited Ape original elegible en el momento del registro.'},
  },
  {
    id:'suited-apes-mutant-mint',projectId,
    title:'Mutant Broker Apes holder mint',
    description:'The Suited Ape Society holder mint is scheduled for Monday, November 30 at 4 a.m. Pacific. Check the organizer’s eligibility terms on its official OpenSea collection.',
    startsAt:Date.parse('2026-11-30T12:00:00Z'),endsAt:null,typeId:'nft',artwork:hero,
    destination:mutant,sourceUrl:'https://x.com/TheSuitedApes/status/2123384257410150570',
    access:'Organizer-announced free mint for eligible original Suited Ape holders. Network fees may apply.',
    es:{title:'Acuñación de Mutant Broker Apes para titulares',description:'La acuñación para titulares de Suited Ape Society está programada para el lunes 30 de noviembre a las 4 a. m. del Pacífico. Consulta los requisitos del organizador en su colección oficial de OpenSea.',access:'El organizador anunció acuñación gratuita para los titulares elegibles de Suited Apes originales. Pueden aplicarse comisiones de red.'},
  },
];

export function editorialCalendar(projects:Pick<Project,'id'|'name'|'slug'|'classification'>[],now?:number):CalendarEvent[]{
  const available=new Map(projects.map(project=>[project.id,project]));
  return editorialEvents.flatMap(event=>{
    const project=available.get(event.projectId);
    if(!project || (now!==undefined && event.startsAt<now))return [];
    return [{...event,projectName:project.name,projectSlug:project.slug,status:'published',featured:false,updatedAt:day,revision:1,hasPublished:true,editorial:true,
      categories:project.classification?[project.classification.primary,...project.classification.secondary]:[]}];
  });
}

export function editorialCalendarEntry(project:Pick<Project,'id'|'name'|'slug'|'classification'>,id:string){
  return editorialCalendar([project]).find(event=>event.id===id);
}
