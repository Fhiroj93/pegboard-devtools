/**
 * The 252 names of HTML 4, which every program understands: name, number in hex, what it is.
 * HTML 5 knows 2,000 more. The browser itself reads those, see decodeEntities.
 */
const list = `
quot 22 quotation mark
amp 26 ampersand
lt 3c less-than sign
gt 3e greater-than sign
nbsp a0 no-break space
iexcl a1 inverted exclamation mark
cent a2 cent sign
pound a3 pound sign
curren a4 currency sign
yen a5 yen sign
brvbar a6 broken bar
sect a7 section sign
uml a8 diaeresis
copy a9 copyright sign
ordf aa feminine ordinal indicator
laquo ab left-pointing double angle quotation mark
not ac not sign
shy ad soft hyphen
reg ae registered sign
macr af macron
deg b0 degree sign
plusmn b1 plus-minus sign
sup2 b2 superscript two
sup3 b3 superscript three
acute b4 acute accent
micro b5 micro sign
para b6 pilcrow sign
middot b7 middle dot
cedil b8 cedilla
sup1 b9 superscript one
ordm ba masculine ordinal indicator
raquo bb right-pointing double angle quotation mark
frac14 bc vulgar fraction one quarter
frac12 bd vulgar fraction one half
frac34 be vulgar fraction three quarters
iquest bf inverted question mark
Agrave c0 latin capital letter a with grave
Aacute c1 latin capital letter a with acute
Acirc c2 latin capital letter a with circumflex
Atilde c3 latin capital letter a with tilde
Auml c4 latin capital letter a with diaeresis
Aring c5 latin capital letter a with ring above
AElig c6 latin capital letter ae
Ccedil c7 latin capital letter c with cedilla
Egrave c8 latin capital letter e with grave
Eacute c9 latin capital letter e with acute
Ecirc ca latin capital letter e with circumflex
Euml cb latin capital letter e with diaeresis
Igrave cc latin capital letter i with grave
Iacute cd latin capital letter i with acute
Icirc ce latin capital letter i with circumflex
Iuml cf latin capital letter i with diaeresis
ETH d0 latin capital letter eth
Ntilde d1 latin capital letter n with tilde
Ograve d2 latin capital letter o with grave
Oacute d3 latin capital letter o with acute
Ocirc d4 latin capital letter o with circumflex
Otilde d5 latin capital letter o with tilde
Ouml d6 latin capital letter o with diaeresis
times d7 multiplication sign
Oslash d8 latin capital letter o with stroke
Ugrave d9 latin capital letter u with grave
Uacute da latin capital letter u with acute
Ucirc db latin capital letter u with circumflex
Uuml dc latin capital letter u with diaeresis
Yacute dd latin capital letter y with acute
THORN de latin capital letter thorn
szlig df latin small letter sharp s
agrave e0 latin small letter a with grave
aacute e1 latin small letter a with acute
acirc e2 latin small letter a with circumflex
atilde e3 latin small letter a with tilde
auml e4 latin small letter a with diaeresis
aring e5 latin small letter a with ring above
aelig e6 latin small letter ae
ccedil e7 latin small letter c with cedilla
egrave e8 latin small letter e with grave
eacute e9 latin small letter e with acute
ecirc ea latin small letter e with circumflex
euml eb latin small letter e with diaeresis
igrave ec latin small letter i with grave
iacute ed latin small letter i with acute
icirc ee latin small letter i with circumflex
iuml ef latin small letter i with diaeresis
eth f0 latin small letter eth
ntilde f1 latin small letter n with tilde
ograve f2 latin small letter o with grave
oacute f3 latin small letter o with acute
ocirc f4 latin small letter o with circumflex
otilde f5 latin small letter o with tilde
ouml f6 latin small letter o with diaeresis
divide f7 division sign
oslash f8 latin small letter o with stroke
ugrave f9 latin small letter u with grave
uacute fa latin small letter u with acute
ucirc fb latin small letter u with circumflex
uuml fc latin small letter u with diaeresis
yacute fd latin small letter y with acute
thorn fe latin small letter thorn
yuml ff latin small letter y with diaeresis
OElig 152 latin capital ligature oe
oelig 153 latin small ligature oe
Scaron 160 latin capital letter s with caron
scaron 161 latin small letter s with caron
Yuml 178 latin capital letter y with diaeresis
fnof 192 latin small letter f with hook
circ 2c6 modifier letter circumflex accent
tilde 2dc small tilde
Alpha 391 greek capital letter alpha
Beta 392 greek capital letter beta
Gamma 393 greek capital letter gamma
Delta 394 greek capital letter delta
Epsilon 395 greek capital letter epsilon
Zeta 396 greek capital letter zeta
Eta 397 greek capital letter eta
Theta 398 greek capital letter theta
Iota 399 greek capital letter iota
Kappa 39a greek capital letter kappa
Lambda 39b greek capital letter lamda
Mu 39c greek capital letter mu
Nu 39d greek capital letter nu
Xi 39e greek capital letter xi
Omicron 39f greek capital letter omicron
Pi 3a0 greek capital letter pi
Rho 3a1 greek capital letter rho
Sigma 3a3 greek capital letter sigma
Tau 3a4 greek capital letter tau
Upsilon 3a5 greek capital letter upsilon
Phi 3a6 greek capital letter phi
Chi 3a7 greek capital letter chi
Psi 3a8 greek capital letter psi
Omega 3a9 greek capital letter omega
alpha 3b1 greek small letter alpha
beta 3b2 greek small letter beta
gamma 3b3 greek small letter gamma
delta 3b4 greek small letter delta
epsilon 3b5 greek small letter epsilon
zeta 3b6 greek small letter zeta
eta 3b7 greek small letter eta
theta 3b8 greek small letter theta
iota 3b9 greek small letter iota
kappa 3ba greek small letter kappa
lambda 3bb greek small letter lamda
mu 3bc greek small letter mu
nu 3bd greek small letter nu
xi 3be greek small letter xi
omicron 3bf greek small letter omicron
pi 3c0 greek small letter pi
rho 3c1 greek small letter rho
sigmaf 3c2 greek small letter final sigma
sigma 3c3 greek small letter sigma
tau 3c4 greek small letter tau
upsilon 3c5 greek small letter upsilon
phi 3c6 greek small letter phi
chi 3c7 greek small letter chi
psi 3c8 greek small letter psi
omega 3c9 greek small letter omega
thetasym 3d1 greek theta symbol
upsih 3d2 greek upsilon with hook symbol
piv 3d6 greek pi symbol
ensp 2002 en space
emsp 2003 em space
thinsp 2009 thin space
zwnj 200c zero width non-joiner
zwj 200d zero width joiner
lrm 200e left-to-right mark
rlm 200f right-to-left mark
ndash 2013 en dash
mdash 2014 em dash
lsquo 2018 left single quotation mark
rsquo 2019 right single quotation mark
sbquo 201a single low-9 quotation mark
ldquo 201c left double quotation mark
rdquo 201d right double quotation mark
bdquo 201e double low-9 quotation mark
dagger 2020 dagger
Dagger 2021 double dagger
bull 2022 bullet
hellip 2026 horizontal ellipsis
permil 2030 per mille sign
prime 2032 prime
Prime 2033 double prime
lsaquo 2039 single left-pointing angle quotation mark
rsaquo 203a single right-pointing angle quotation mark
oline 203e overline
frasl 2044 fraction slash
euro 20ac euro sign
image 2111 black-letter capital i
weierp 2118 script capital p
real 211c black-letter capital r
trade 2122 trade mark sign
alefsym 2135 alef symbol
larr 2190 leftwards arrow
uarr 2191 upwards arrow
rarr 2192 rightwards arrow
darr 2193 downwards arrow
harr 2194 left right arrow
crarr 21b5 downwards arrow with corner leftwards
lArr 21d0 leftwards double arrow
uArr 21d1 upwards double arrow
rArr 21d2 rightwards double arrow
dArr 21d3 downwards double arrow
hArr 21d4 left right double arrow
forall 2200 for all
part 2202 partial differential
exist 2203 there exists
empty 2205 empty set
nabla 2207 nabla
isin 2208 element of
notin 2209 not an element of
ni 220b contains as member
prod 220f n-ary product
sum 2211 n-ary summation
minus 2212 minus sign
lowast 2217 asterisk operator
radic 221a square root
prop 221d proportional to
infin 221e infinity
ang 2220 angle
and 2227 logical and
or 2228 logical or
cap 2229 intersection
cup 222a union
int 222b integral
there4 2234 therefore
sim 223c tilde operator
cong 2245 approximately equal to
asymp 2248 almost equal to
ne 2260 not equal to
equiv 2261 identical to
le 2264 less-than or equal to
ge 2265 greater-than or equal to
sub 2282 subset of
sup 2283 superset of
nsub 2284 not a subset of
sube 2286 subset of or equal to
supe 2287 superset of or equal to
oplus 2295 circled plus
otimes 2297 circled times
perp 22a5 up tack
sdot 22c5 dot operator
lceil 2308 left ceiling
rceil 2309 right ceiling
lfloor 230a left floor
rfloor 230b right floor
lang 27e8 mathematical left angle bracket
rang 27e9 mathematical right angle bracket
loz 25ca lozenge
spades 2660 black spade suit
clubs 2663 black club suit
hearts 2665 black heart suit
diams 2666 black diamond suit
`;

export interface Entity {
  name: string;
  sign: string;
  code: number;
  words: string;
}

export const entities: readonly Entity[] = list
  .trim()
  .split("\n")
  .map((line) => {
    const [name, hex, ...words] = line.split(" ");
    const code = parseInt(hex, 16);
    return { name, code, sign: String.fromCodePoint(code), words: words.join(" ") };
  });

export const nameOf: ReadonlyMap<string, string> = new Map(entities.map(({ sign, name }) => [sign, name]));
export const signOf: ReadonlyMap<string, string> = new Map([...entities.map(({ sign, name }) => [name, sign] as const), ["apos", "'"]]);
