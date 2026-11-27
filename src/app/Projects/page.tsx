import PokedexDevice from '../components/PokedexDevice';
import LegacyEntryRedirect from '../components/LegacyEntryRedirect';

export default function Projects() {
    return (
        <main className="min-h-screen flex flex-col items-center py-16 sm:py-20 px-4">
            <PokedexDevice />
            <LegacyEntryRedirect />
        </main>
    );
}
