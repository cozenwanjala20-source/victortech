import Projects from '../components/Projects.jsx';
import Services from '../components/Services.jsx';

export default function ProjectsPage() {
  return (
    <div className="bg-white">
      <Projects showViewAllLink={false} headingLevel="page" />
      <Services />
    </div>
  );
}
