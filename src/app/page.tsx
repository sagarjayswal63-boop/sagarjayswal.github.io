import Header from '@/components/Header';
import FactoryExperience from '@/components/factory/FactoryExperience';
import Hero from '@/components/sections/Hero';
import Projects from '@/components/sections/Projects';
import Experience from '@/components/sections/Experience';
import Skills from '@/components/sections/Skills';
import Contact from '@/components/sections/Contact';
export default function Page() {
  return <><Header /><FactoryExperience /><main id="main" tabIndex={-1}><Hero /><Projects /><Experience /><Skills /><Contact /></main></>;
}
