'use client';
import {Cloud,LoaderCircle,Smartphone} from 'lucide-react';
import {usePublicLocale} from './PublicLocaleContext';
import type {ProjectLibrary} from './use-project-library';
export function LibrarySyncStatus({ library }: { library: ProjectLibrary }) {
  const {t}=usePublicLocale();
  const Icon = library.status === 'loading' || library.busy ? LoaderCircle : library.isCloud ? Cloud : Smartphone;
  const label = library.status === 'loading' ? 'Opening your library' : library.busy ? 'Saving to your account' : library.status === 'error' ? 'Connection needs attention' : library.isCloud ? 'Saved to your account' : library.storageAvailable ? 'Saved on this device' : 'Available for this visit';
  return <span className={'library-sync ' + (library.status === 'error' ? 'sync-error' : '')} role="status"><Icon size={14} className={library.status === 'loading' || library.busy ? 'rmt-spin' : ''} />{t(label)}</span>;
}

