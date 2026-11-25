import {projectPageMetadata,renderProjectPage,type ProjectPageProps} from '@/lib/server/public-project-page';
export const dynamic = 'force-dynamic';
export function generateMetadata(props: ProjectPageProps) {return projectPageMetadata(props,'en');}
export default function Page(props: ProjectPageProps) {return renderProjectPage(props,'en');}
