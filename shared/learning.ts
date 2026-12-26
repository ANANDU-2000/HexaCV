/**
 * Hand-picked, official or long-standing free learning pages. Links are only
 * ever taken from this list: AI text is never trusted to name a URL.
 */
export type Resource = { title: string; url: string };

const RESOURCES: Record<string, Resource[]> = {
  JavaScript: [{ title: "MDN JavaScript Guide", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide" }],
  TypeScript: [{ title: "TypeScript Handbook", url: "https://www.typescriptlang.org/docs/handbook/intro.html" }],
  Python: [{ title: "The Python Tutorial", url: "https://docs.python.org/3/tutorial/" }],
  Java: [{ title: "Learn Java (dev.java)", url: "https://dev.java/learn/" }],
  Go: [{ title: "A Tour of Go", url: "https://go.dev/tour/" }],
  Rust: [{ title: "The Rust Programming Language", url: "https://doc.rust-lang.org/book/" }],
  Kotlin: [{ title: "Kotlin documentation", url: "https://kotlinlang.org/docs/home.html" }],
  SQL: [{ title: "PostgreSQL Tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html" }],
  PostgreSQL: [{ title: "PostgreSQL Tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html" }],
  MySQL: [{ title: "MySQL Tutorial", url: "https://dev.mysql.com/doc/refman/en/tutorial.html" }],
  MongoDB: [{ title: "MongoDB Manual", url: "https://www.mongodb.com/docs/manual/" }],
  HTML: [{ title: "MDN: Learn web development", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development" }],
  CSS: [{ title: "MDN CSS", url: "https://developer.mozilla.org/en-US/docs/Web/CSS" }],
  "Tailwind CSS": [{ title: "Tailwind CSS documentation", url: "https://tailwindcss.com/docs" }],
  React: [{ title: "React: Learn", url: "https://react.dev/learn" }],
  "Next.js": [{ title: "Next.js documentation", url: "https://nextjs.org/docs" }],
  Angular: [{ title: "Angular tutorials", url: "https://angular.dev/tutorials" }],
  Vue: [{ title: "Vue guide", url: "https://vuejs.org/guide/introduction.html" }],
  "Node.js": [{ title: "Node.js: Learn", url: "https://nodejs.org/en/learn" }],
  Django: [{ title: "Django tutorial", url: "https://docs.djangoproject.com/en/stable/intro/tutorial01/" }],
  Flask: [{ title: "Flask tutorial", url: "https://flask.palletsprojects.com/en/stable/tutorial/" }],
  FastAPI: [{ title: "FastAPI tutorial", url: "https://fastapi.tiangolo.com/tutorial/" }],
  "Spring Boot": [{ title: "Spring guides", url: "https://spring.io/guides" }],
  Git: [{ title: "Pro Git book", url: "https://git-scm.com/book/en/v2" }],
  Docker: [{ title: "Docker: Get started", url: "https://docs.docker.com/get-started/" }],
  Kubernetes: [{ title: "Kubernetes basics", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/" }],
  Linux: [{ title: "Linux Journey", url: "https://linuxjourney.com/" }],
  AWS: [{ title: "AWS getting started", url: "https://aws.amazon.com/getting-started/" }],
  Azure: [{ title: "Microsoft Learn: Azure", url: "https://learn.microsoft.com/en-us/training/azure/" }],
  GCP: [{ title: "Google Cloud documentation", url: "https://cloud.google.com/docs" }],
  "Machine Learning": [{ title: "Google Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course" }],
  PyTorch: [{ title: "PyTorch tutorials", url: "https://pytorch.org/tutorials/" }],
  TensorFlow: [{ title: "TensorFlow tutorials", url: "https://www.tensorflow.org/tutorials" }],
  "REST APIs": [{ title: "MDN: HTTP", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP" }],
  GraphQL: [{ title: "GraphQL: Learn", url: "https://graphql.org/learn/" }],
};

const byName = new Map(Object.entries(RESOURCES).map(([name, list]) => [name.toLowerCase(), list]));

export const resourcesFor = (skill: string): Resource[] => byName.get(skill.toLowerCase()) ?? [];
