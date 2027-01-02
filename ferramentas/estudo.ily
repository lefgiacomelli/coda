%% Modelo de estudo da Coda: uma pauta por voz cantada (melodia, S, C, T, B), cada uma com
%% uma só linha de letra. Órgão e cifras não entram: a tela é de quem canta.
\version "2.24.0"

\score {
  <<
    \new Devnull { \marcasSeHouver }
    \new Devnull { \estudoQuebra }
    \new ChoirStaff <<
      \pautaCoro "melodia" "treble"
      \pautaCoro "soprano" "treble"
      \pautaCoro "contralto" "treble"
      \pautaCoro "tenor" "treble_8"
      \pautaCoro "baixo" "bass"
    >>
  >>
  \layout { }
}
