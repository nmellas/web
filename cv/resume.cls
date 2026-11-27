% Clase de CV basada en la plantilla pública resume.cls (Trey Hunner)
\ProvidesClass{resume}[2026/11/26 Resume class]
\LoadClass[11pt,letterpaper]{article}

\usepackage[parfill]{parskip}
\usepackage{array}
\usepackage{ifthen}

\pagestyle{empty}

% Nombre
\def \name#1{\def\@name{#1}}
\def \@name {}

% Direcciones (hasta dos líneas)
\def \addressSep {$\diamond$}
\let \@addressone \relax
\let \@addresstwo \relax
\let \@addressthree \relax
\def \address #1{%
  \@ifundefined{@addresstwo}{%
    \def \@addresstwo {#1}%
  }{%
    \@ifundefined{@addressthree}{%
      \def \@addressthree {#1}%
    }{%
      \def \@addressone {#1}%
    }%
  }%
}

\def \printaddress #1{%
  \begingroup
    \def \\ {\addressSep\ }%
    \centerline{#1}%
  \endgroup
  \par
  \addressskip
}

\def \printname {%
  \begingroup
    \hfil{\MakeUppercase{\namesize\bf \@name}}\hfil
    \nameskip\break
  \endgroup
}

\let\ori@document=\document
\renewcommand{\document}{%
  \ori@document
  \printname
  \@ifundefined{@addressone}{}{\printaddress{\@addressone}}%
  \@ifundefined{@addresstwo}{}{\printaddress{\@addresstwo}}%
  \@ifundefined{@addressthree}{}{\printaddress{\@addressthree}}%
}

% Secciones
\newenvironment{rSection}[1]{%
  \sectionskip
  \MakeUppercase{\bf #1}%
  \sectionlineskip
  \hrule
  \begin{list}{}{\setlength{\leftmargin}{1.5em}}%
  \item[]
}{%
  \end{list}
}

\def\namesize{\huge}
\def\addressskip{\smallskip}
\def\sectionlineskip{\medskip}
\def\nameskip{\bigskip}
\def\sectionskip{\medskip}
