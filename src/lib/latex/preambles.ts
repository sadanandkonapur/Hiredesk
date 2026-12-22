export const PREAMBLE_CLASSIC = String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=0.75in]{geometry}
\usepackage[hidelinks]{hyperref}
\usepackage{enumitem}
\setlist[itemize]{leftmargin=1.2em,itemsep=2pt,topsep=2pt}
\setlength{\parindent}{0pt}
\setlength{\parskip}{4pt}
\pagestyle{empty}

\newcommand{\resumesection}[1]{%
  \vspace{8pt}
  {\large\bfseries #1}\par
  \vspace{-4pt}\rule{\linewidth}{0.6pt}\par
  \vspace{2pt}
}
`;
