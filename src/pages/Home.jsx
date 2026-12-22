import Hero from '../components/Hero.jsx';
import About from '../components/About.jsx';
import Skills from '../components/Skills.jsx';
import Projects from '../components/Projects.jsx';
import Services from '../components/Services.jsx';
import SocialLinks from '../components/SocialLinks.jsx';
import Support from '../components/Support.jsx';
import Location from '../components/Location.jsx';
import Contact from '../components/Contact.jsx';

export default function Home() {
  return (
    <>
      <Hero />
      <About />
      <Skills />
      <Projects showViewAllLink />
      <Services />
      <SocialLinks />
      <Support />
      <Location />
      <Contact />
    </>
  );
}
