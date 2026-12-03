# Construye informe/index.html: informe técnico del simulador de la Unidad 4.
import html, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from flujo import chart

S = lambda t, side, to=None, label='Sí', main='No', kind=None: {'k': 'dec', 't': t, 'main': main, 'side': {'t': side, 'to': to, 'label': label, 'kind': kind}}
P = lambda t: {'k': 'proc', 't': t}
IO = lambda t: {'k': 'io', 't': t}
ST = lambda t='Inicio': {'k': 'start', 't': t}
EN = lambda t='Fin': {'k': 'end', 't': t}
D = lambda t, main='Sí': {'k': 'dec', 't': t, 'main': main}

URL = 'https://christopher-26.github.io/simulador-metodos-numericos/'
REPO = 'https://github.com/christopher-26/simulador-metodos-numericos'

SECTIONS = [
  dict(id='general', n='Visión general', title='Cómo funciona el simulador completo',
    img='inicio.png', cap='Portada: menú de módulos a la izquierda, animación de un engranaje dibujado por la DFT y los tres ejes temáticos del sílabo.',
    what='Es una página web que se abre con un enlace desde la computadora o el celular, sin instalar nada. Cubre los tres ejes temáticos de la Unidad 4 del sílabo: sistemas lineales (Gauss, LU, condición numérica), sistemas iterativos (Jacobi, Gauss-Seidel) y transformada de Fourier (DFT, FFT, análisis espectral). Todos los cálculos se hacen en el navegador del estudiante con código propio en JavaScript; los gráficos usan la librería Plotly.',
    how=['Abrir el enlace y elegir un módulo en el menú (a la izquierda en PC, arriba en el celular).',
         'Escribir los datos: un sistema Ax = b o una señal. El sistema se comparte entre Gauss, LU, Condición, Iterativos y el Asesor: se escribe una vez y se compara con todos los métodos.',
         'Avanzar paso a paso, mover los controles y leer los resultados, gráficos 2D/3D y la decisión que sugiere cada caso.'],
    io=[('Entradas', 'Sistemas Ax = b de 2×2 a 10×10, señales (suma de senos o una función escrita), parámetros de cada caso real.'),
        ('Salidas', 'Pasos del método, soluciones, tablas de iteraciones, indicadores (determinante, residuo, κ, ρ(T)), gráficos 2D y 3D y recomendaciones.'),
        ('Archivos', 'index.html, styles.css, js/numeric.js (cálculos), js/ui.js (interfaz común), js/panels/*.js (un archivo por módulo), tests/numeric.test.mjs (15 pruebas).')],
    flow=[ST(), IO('Abrir el enlace en PC o celular'), P('Elegir un módulo en el menú'),
          S('¿Es un módulo de sistemas lineales?', 'Fourier, series, espectro en vivo o casos: ingresar señal o parámetros', to=5, label='No', main='Sí'),
          IO('Ingresar Ax = b (tabla, ecuaciones o texto)'),
          P('Calcular con el núcleo numérico (numeric.js)'), P('Mostrar pasos, tablas y gráficos 2D/3D'),
          S('¿El estudiante cambia algún dato?', 'Volver a calcular al instante', to=5, main='No'), EN()]),

  dict(id='datos', n='Ingreso de datos', title='Editor del sistema Ax = b (compartido)',
    img=None, cap=None,
    what='Bloque que aparece arriba de Gauss, LU, Condición, Iterativos y Asesor. Permite escribir el sistema de tres maneras y lo comparte con todos esos módulos, de modo que al cambiar un número se recalcula todo. Incluye 10 ejemplos de clase (Chapra 3×3, circuito, Leontief, Hilbert mal condicionada, pivote cero, «Jacobi converge y Gauss-Seidel no», etc.) y un botón Aleatorio que genera sistemas con solución entera.',
    how=['Tabla: se escribe cada coeficiente y el vector b (columna con borde magenta). Acepta decimales con punto o coma y fracciones como 1/3.',
         'Ecuaciones: una por línea, por ejemplo «2x + 3y − z = 5». El programa separa los términos, pasa todo al lado izquierdo y ordena las variables (x, y, z, w o x1, x2…).',
         'Texto: una fila por línea «coeficientes | b». Sirve para pegar desde Excel.',
         'Tamaño n: cambia entre 2 y 10 incógnitas conservando los valores existentes.'],
    io=[('Validación', 'Si un valor no es número, si una ecuación tiene dos «=» o si hay distinto número de ecuaciones que de incógnitas, se indica exactamente qué fila o término falla.'),
        ('Memoria', 'El último sistema queda guardado en el navegador para la siguiente visita.')],
    flow=[ST(), IO('Elegir modo: tabla, ecuaciones o texto'),
          S('¿Modo ecuaciones?', 'Separar términos, mover todo a la izquierda y ordenar variables', to=3, main='No'),
          P('Leer números (decimales, comas, fracciones, pegado desde Excel)'),
          S('¿Datos válidos?', 'Mostrar qué fila o término falla y pedir corrección', to=1, label='No', main='Sí'),
          P('Guardar el sistema compartido (y en el navegador)'),
          IO('Avisar a Gauss, LU, Condición, Iterativos y Asesor para recalcular'), EN()]),

  dict(id='gauss', n='Eliminación de Gauss', title='Eliminación de Gauss paso a paso, con geometría 2D y 3D',
    img='gauss.png', cap='Ejemplo de Chapra 3×3: la matriz aumentada, el reproductor de pasos, los tres planos en 3D que se cortan en la solución (3, −2.5, 7) y el resultado con determinante y residuo.',
    what='Resuelve Ax = b convirtiendo la matriz aumentada [A | b] en triangular superior con operaciones de fila y luego despejando de abajo hacia arriba. Cada operación queda guardada como un paso que se puede reproducir, adelantar o retroceder, con la fila que se modifica y el pivote resaltados.',
    how=['Escribir o elegir el sistema en el editor.', 'Dejar marcado o desmarcar «Pivoteo parcial» para comparar (con «Pivote cero» falla sin pivoteo).',
         'Usar ⏮ ◀ ▶ ▶| o la barra para recorrer los pasos; ▶ los reproduce solos.',
         'Leer el texto de cada paso, por ejemplo «F2 ← F2 − (0.0333)·F1», y mirar cómo cambia el gráfico.'],
    calc=['Pivoteo parcial: en la columna k se elige la fila con mayor |aᵢₖ| y se intercambia con la fila k.',
          'Eliminación: mᵢₖ = aᵢₖ / aₖₖ y Fᵢ ← Fᵢ − mᵢₖ·Fₖ para cada fila i debajo del pivote.',
          'Sustitución regresiva: xᵢ = (bᵢ − Σⱼ>ᵢ aᵢⱼ·xⱼ) / aᵢᵢ.',
          'Determinante = (−1)^(intercambios) · producto de la diagonal; residuo = ‖b − Ax‖∞; se cuentan las operaciones (≈ 2n³/3).',
          'Si un pivote es casi cero (|aₖₖ| < 10⁻¹² · máx |aᵢⱼ|) se avisa que la matriz es singular.'],
    io=[('Gráfico', 'n = 2: dos rectas y su punto de cruce. n = 3: tres planos en 3D que se pueden girar con el dedo o el ratón. n ≥ 4: barras con el valor de cada incógnita.')],
    flow=[ST(), IO('Leer A y b; armar [A | b]'), P('k = 1'),
          S('¿Pivoteo parcial activo?', 'Intercambiar la fila k con la de mayor |aᵢₖ|', to=4, label='Sí', main='No'),
          S('¿Pivote aₖₖ ≈ 0?', 'Matriz singular: mostrar aviso', label='Sí', main='No'),
          P('Para cada i > k: mᵢₖ = aᵢₖ/aₖₖ y Fᵢ ← Fᵢ − mᵢₖ·Fₖ (se guarda cada paso)'),
          S('¿k < n − 1?', 'k = k + 1', to=3, label='Sí', main='No'),
          P('Sustitución regresiva: xᵢ = (bᵢ − Σ aᵢⱼxⱼ) / aᵢᵢ'),
          P('Calcular det(A), residuo ‖b − Ax‖∞ y número de operaciones'),
          IO('Mostrar pasos animados, rectas o planos 3D y la solución'), EN()]),

  dict(id='lu', n='Factorización LU', title='Factorización LU con pivoteo (PA = LU) y reutilización',
    img='lu.png', cap='Construcción de P, L y U columna por columna, las dos sustituciones y el gráfico que compara el costo de repetir Gauss con reutilizar LU.',
    what='Descompone la matriz una sola vez en PA = LU (L triangular inferior con unos en la diagonal, U triangular superior, P registra los intercambios de filas). Después cada sistema se resuelve con dos sustituciones baratas. Muestra por qué conviene cuando la misma matriz se usa con muchos vectores b (distintas cargas en una estructura, distintas demandas en una economía).',
    how=['Recorrer los pasos para ver cómo se llenan los multiplicadores en L y los ceros en U.', 'Leer Pb, y (Ly = Pb) y x (Ux = y).',
         'En «¿Cuándo gana LU frente a Gauss?», escribir varios vectores b (uno por línea) y resolverlos todos con la misma factorización.'],
    calc=['Por columna k: pivote = mayor |uᵢₖ|; se intercambian filas en U, en la parte ya calculada de L y en P.',
          'lᵢₖ = uᵢₖ / uₖₖ se guarda en L y se resta lᵢₖ·(fila k) en U.',
          'Sustitución hacia adelante Ly = Pb y hacia atrás Ux = y.',
          'Verificación ‖PA − LU‖∞ ≈ 0 y det(A) = ±∏ uᵢᵢ.',
          'Costo: factorizar ≈ 2n³/3 operaciones una vez; cada nuevo b ≈ 2n².'],
    flow=[ST(), IO('Leer A y b'), P('L = I, U = A, P = identidad, k = 1'),
          P('Elegir el pivote (mayor |uᵢₖ|) e intercambiar filas en U, L y P'),
          S('¿uₖₖ ≈ 0?', 'Matriz singular: mostrar aviso', main='No'),
          P('lᵢₖ = uᵢₖ / uₖₖ; eliminar debajo del pivote en U'),
          S('¿k < n?', 'k = k + 1', to=3, main='No'),
          P('Ly = Pb (sustitución hacia adelante)'), P('Ux = y (sustitución hacia atrás)'),
          P('Verificar ‖PA − LU‖ y det = ±∏ uᵢᵢ'),
          S('¿Hay más vectores b?', 'Reutilizar L y U sin volver a factorizar', to=7, main='No'),
          IO('Mostrar P, L, U, y, x y gráfico de costos'), EN()]),

  dict(id='cond', n='Condición numérica', title='Número de condición y sensibilidad de la solución',
    img='cond.png', cap='κ∞, κ₂ y cifras que se pueden perder; la barra de 1 a 10¹⁶ con zonas buena, moderada y mala; la inversa A⁻¹ y el experimento de perturbaciones.',
    what='Mide cuánto puede amplificar la matriz un error en los datos. Calcula κ(A) = ‖A‖·‖A⁻¹‖ en dos normas, lo ubica en una escala y lo demuestra con un experimento: perturba b muchas veces al azar y grafica el error relativo de x contra el de b, junto con la cota teórica.',
    how=['Elegir por ejemplo «Mal condicionada (Hilbert 4×4)» o «Rectas casi paralelas».', 'Mover el control «Tamaño del error en b» para ver cómo crece el error en x.'],
    calc=['A⁻¹ con LU (una columna por cada vector unitario).', 'κ∞ = ‖A‖∞·‖A⁻¹‖∞ (norma de la fila de mayor suma absoluta).',
          'κ₂ = σmáx/σmín: raíces de los valores propios de AᵀA, calculados con el método de rotaciones de Jacobi.',
          'Cifras perdidas ≈ log₁₀ κ. Clasificación: κ < 10² buena, < 10⁵ moderada, ≥ 10⁵ mala.',
          'Experimento: 120 perturbaciones δb; se resuelve A(x + δx) = b + δb y se verifica ‖δx‖/‖x‖ ≤ κ·‖δb‖/‖b‖.'],
    flow=[ST(), IO('Leer A y b'), P('Calcular A⁻¹ con la factorización LU'),
          S('¿A es singular?', 'κ = ∞: no hay solución única', main='No'),
          P('κ∞ = ‖A‖∞·‖A⁻¹‖∞ y κ₂ = σmáx/σmín'), P('Clasificar: buena, moderada o mala'),
          P('Generar 120 perturbaciones δb del tamaño elegido'), P('Resolver cada sistema perturbado y medir el error en x'),
          IO('Mostrar indicadores, barra, A⁻¹ y gráfico con la cota κ'), EN()]),

  dict(id='iter', n='Jacobi y Gauss-Seidel', title='Métodos iterativos: Jacobi, Gauss-Seidel y SOR',
    img='iter.png', cap='Los tres métodos sobre el mismo sistema: iteraciones y radio espectral, dominancia diagonal, error por iteración en escala logarítmica, recorrido 3D hacia la solución y tabla de iteraciones.',
    what='Resuelve el sistema partiendo de un valor inicial y corrigiéndolo en cada iteración con tres métodos a la vez. Explica por qué convergen o no: revisa la dominancia diagonal fila por fila, calcula el radio espectral ρ(T) de cada método y estima cuántas iteraciones harán falta. Si la matriz no es dominante, busca un orden de filas que sí lo sea y ofrece reordenarla.',
    how=['Elegir tolerancia (10⁻³, 10⁻⁶ o 10⁻¹⁰), máximo de iteraciones, valor inicial x⁰ y el factor ω de SOR (o «usar ω óptimo»).',
         'Comparar las curvas de error: una recta descendente es convergencia lineal con pendiente ≈ log₁₀ ρ(T).',
         'Mover «Mostrar hasta la iteración» para ver el recorrido en el plano (2×2) o en 3D (3×3).',
         'Probar el ejemplo «Jacobi converge y Gauss-Seidel no».'],
    calc=['Jacobi: xᵢ⁽ᵏ⁺¹⁾ = (bᵢ − Σⱼ≠ᵢ aᵢⱼ xⱼ⁽ᵏ⁾) / aᵢᵢ (usa solo valores anteriores).',
          'Gauss-Seidel: igual, pero usa cada valor nuevo apenas se calcula.',
          'SOR: xᵢ ← (1 − ω)·xᵢ + ω·(valor de Gauss-Seidel); ω óptimo ≈ 2 / (1 + √(1 − ρ_J²)).',
          'Criterio de parada: εₐ = ‖xᵏ⁺¹ − xᵏ‖∞ / ‖xᵏ⁺¹‖∞ < tolerancia; se detecta divergencia si los valores crecen sin control.',
          'ρ(T) se calcula con la fórmula de Gelfand ρ = lím ‖Tᵏ‖^(1/k), elevando T al cuadrado 24 veces.'],
    flow=[ST(), IO('Leer A, b, tolerancia, máximo de iteraciones, x⁰ y ω'),
          S('¿Algún aᵢᵢ = 0?', 'Pedir reordenar las filas', label='Sí', main='No'),
          P('Revisar dominancia diagonal y calcular ρ(T) de cada método'), P('k = 0'),
          P('Calcular xᵏ⁺¹ con Jacobi, Gauss-Seidel y SOR'), P('εₐ = ‖xᵏ⁺¹ − xᵏ‖∞ / ‖xᵏ⁺¹‖∞'),
          S('¿εₐ < tolerancia?', 'Si k < máximo: k = k + 1 y repetir; si no, «no converge»', to=5, label='No', main='Sí'),
          IO('Mostrar iteraciones, ρ(T), curvas de error, recorrido 2D/3D y tabla'), EN()]),

  dict(id='fourier', n='DFT, FFT y espectro', title='Transformada de Fourier: DFT, FFT y análisis espectral',
    img='fourier.png', cap='Caso «red eléctrica de 60 Hz con armónicos»: señal en el tiempo, espectro con picos en 60, 180 y 300 Hz, filtrado con la IFFT, comparación DFT contra FFT y espectrograma 3D.',
    what='Arma una señal (suma de senos o una función f(t) escrita por el estudiante), la muestrea y calcula su espectro con una FFT programada desde cero. Encuentra los picos de frecuencia, permite filtrar en frecuencia y reconstruir la señal con la transformada inversa, mide en el propio dispositivo cuánto más rápida es la FFT que la DFT y dibuja un espectrograma 3D (tiempo × frecuencia).',
    how=['Elegir un caso de aplicación: red eléctrica (armónicos), nota de guitarra, motor con falla, dos tonos cercanos (resolución), aliasing o chirp.',
         'Cambiar fs, N, ventana (rectangular o Hann) y nivel de ruido; editar, agregar o quitar senos, o escribir f(t).',
         'Aplicar un filtro pasa-bajas, pasa-altas o pasa-banda y comparar la señal filtrada con la original.'],
    calc=['Muestreo: x[n] = f(n/fs) + ruido gaussiano, n = 0…N−1 (N potencia de 2).',
          'FFT radix-2 de Cooley-Tukey: (N/2)·log₂N operaciones contra N² de la DFT directa.',
          'Amplitud de un lado: 2|X[k]|/N (corregida por la ganancia de la ventana de Hann); frecuencia fₖ = k·fs/N.',
          'Resolución Δf = fs/N y frecuencia de Nyquist fs/2; avisa si una componente supera fs/2 (aliasing).',
          'Filtro: X[k] = 0 fuera de la banda y IFFT; espectrograma: FFT por ventanas de 128 muestras desplazadas 64.'],
    flow=[ST(), IO('Elegir caso o escribir senos / f(t); fs, N, ventana y ruido'),
          P('Muestrear x[n] = f(n/fs) + ruido'), P('Aplicar ventana (rectangular o Hann)'),
          P('FFT radix-2 (Cooley-Tukey): X[k]'), P('Amplitud 2|X[k]|/N y detección de picos'),
          S('¿Se eligió un filtro?', 'Poner X[k] = 0 fuera de la banda y aplicar la IFFT', to=7, main='No'),
          P('Espectrograma: FFT por ventanas cortas (STFT)'),
          IO('Mostrar señal, espectro, señal filtrada, espectrograma 3D y DFT vs FFT'), EN()]),

  dict(id='series', n='Series y epiciclos', title='Series de Fourier (fenómeno de Gibbs) y epiciclos',
    img='series.png', cap='Suma parcial de la onda cuadrada con sus coeficientes aₙ y bₙ, y el engranaje reconstruido por círculos que giran (DFT de un dibujo).',
    what='Tiene dos partes. La primera aproxima una función periódica en [−π, π] con su serie de Fourier y muestra cómo mejora al agregar armónicos, incluido el sobrepaso de ~9 % cerca de los saltos (fenómeno de Gibbs). La segunda toma un dibujo hecho con el dedo o el ratón, calcula su DFT y lo vuelve a dibujar con círculos encadenados que giran (epiciclos).',
    how=['Elegir onda cuadrada, triangular, diente de sierra, pulso, seno rectificado o escribir f(t).',
         'Mover «Armónicos N» de 1 a 60 y leer el error RMS y el sobrepaso.',
         'Dibujar una figura cerrada en el recuadro (o usar el ejemplo del engranaje) y mover «Círculos usados».'],
    calc=['a₀ = (1/π)∫f, aₙ = (1/π)∫f·cos(nt), bₙ = (1/π)∫f·sen(nt), integradas con la regla de Simpson compuesta (2000 subintervalos, Unidad 3).',
          'S_N(t) = a₀/2 + Σ (aₙ cos nt + bₙ sen nt); error RMS y sobrepaso máximo.',
          'Epiciclos: el trazo se remuestrea en 256 puntos equiespaciados, se trata como z = x + iy, se aplica la DFT y cada coeficiente es un círculo de radio |Xₖ|/N que gira con frecuencia k.'],
    flow=[ST(), S('¿Serie de una función o dibujo?', 'Dibujo: remuestrear en 256 puntos (x + iy), DFT, ordenar círculos por radio y animar', label='Dibujo', main='Función', kind='ok'),
          IO('Elegir la onda o escribir f(t) y el número de armónicos N'),
          P('Calcular a₀, aₙ y bₙ con la regla de Simpson'), P('S_N(t) = a₀/2 + Σ(aₙ cos nt + bₙ sen nt)'),
          P('Medir error RMS y sobrepaso (Gibbs)'), IO('Mostrar S_N contra f(t) y barras de coeficientes'), EN()]),

  dict(id='mic', n='Espectro en vivo', title='Analizador de espectro en tiempo real',
    img='mic.png', cap='Lectura de frecuencia y nota musical, afinador, espectro en escala logarítmica y espectrograma en cascada (aquí sin señal activa).',
    what='Aplica la misma FFT del curso al sonido del micrófono, unas 60 veces por segundo. Muestra la frecuencia dominante, la nota musical más cercana con su desviación en cents, el espectro y un espectrograma en cascada. Si no hay micrófono, un tono de prueba (diente de sierra) permite ver los armónicos. El audio no se graba ni sale del dispositivo.',
    how=['Pulsar «Usar micrófono» y aceptar el permiso del navegador, o «Usar tono de prueba».', 'Silbar, cantar, tocar un instrumento o acercar el celular a un motor; con el tono, mover su frecuencia.'],
    calc=['Se toman 4096 muestras (a 44.1 o 48 kHz), se aplica ventana de Hann y la FFT propia.',
          'Pico máximo entre 50 Hz y 5 kHz, refinado con interpolación parabólica.',
          'Nota: m = 69 + 12·log₂(f/440); desviación = (m − redondeo(m))·100 cents.'],
    flow=[ST(), S('¿Micrófono o tono de prueba?', 'Tono: oscilador de diente de sierra a la frecuencia elegida', to=2, label='Tono', main='Micrófono', kind='ok'),
          P('Tomar 4096 muestras del audio'), P('Ventana de Hann y FFT propia'),
          P('Pico máximo con interpolación parabólica: frecuencia'), P('Frecuencia a nota musical y cents'),
          IO('Dibujar espectro y cascada'), S('¿Detener?', 'Siguiente fotograma', to=2, label='No', main='Sí'), EN()]),

  dict(id='casos', n='Casos reales', title='Casos reales para tomar decisiones',
    img='casos.png', cap='Placa térmica: superficie de temperatura en 3D, iteraciones de Jacobi, Gauss-Seidel y SOR para una malla de 16 × 16 y la decisión recomendada.',
    what='Cuatro problemas de ingeniería civil, de sistemas y empresarial donde el resultado numérico sirve para decidir.',
    cases=[
      ('Placa térmica (civil, ecuación de Laplace)', 'Malla de m × m puntos (4 a 40) con los cuatro bordes a temperatura fija. Cada punto interior es el promedio de sus cuatro vecinos, lo que da m² ecuaciones. Se resuelve con Jacobi, Gauss-Seidel y SOR (ω óptimo = 2/(1 + sen(π/(m+1)))) hasta que el cambio máximo es menor que 0.001 °C. Decisión: con matrices grandes y dispersas conviene un método iterativo; se compara el número de operaciones contra Gauss.',
       [ST(), IO('Tamaño m y temperaturas de los 4 bordes'), P('Malla (m+2)×(m+2) con bordes fijos'),
        P('Tᵢⱼ = promedio de los 4 vecinos (Jacobi, Gauss-Seidel y SOR)'),
        S('¿Cambio máximo < 0.001 °C?', 'Otra iteración', to=3, label='No', main='Sí'),
        P('Comparar iteraciones y operaciones contra Gauss'), IO('Superficie 3D, barras y decisión'), EN()]),
      ('Circuito eléctrico (sistemas, leyes de Kirchhoff)', 'Circuito de 3 mallas con 5 resistencias y 2 fuentes, dibujado con sus corrientes. Las leyes de Kirchhoff dan un sistema 3×3 que se resuelve con Gauss (se puede abrir paso a paso). Con las corrientes se calcula la potencia P = I²R de cada resistencia. Decisión: indica cuáles superan la potencia nominal elegida (1/4 W a 5 W) y se quemarían.',
       [ST(), IO('R1…R5, V1, V2 y potencia nominal'), P('Kirchhoff de mallas: sistema 3×3'), P('Resolver con Gauss: I₁, I₂, I₃'),
        P('Corriente y potencia P = I²R de cada resistencia'),
        S('¿Alguna P supera la nominal?', 'Avisar qué resistencias se quemarían', to=6, main='No'),
        IO('Diagrama, sistema y gráfico de potencias'), EN()]),
      ('Economía regional (empresarial, modelo de Leontief)', 'Tres sectores (agro, industria, servicios) con su matriz de coeficientes técnicos A y una demanda final d. La producción necesaria cumple (I − A)x = d. Las sumas de las columnas de (I − A)⁻¹ son los multiplicadores. Decisión: el sector con mayor multiplicador es el que más producción genera por cada sol de demanda.',
       [ST(), IO('Coeficientes técnicos A y demanda final d'), P('Resolver (I − A)x = d con Gauss'),
        S('¿Existe solución con x ≥ 0?', 'Modelo no viable: un sector consume más de lo que produce', label='No', main='Sí'),
        P('Multiplicadores: suma de cada columna de (I − A)⁻¹'), IO('Producción, multiplicadores y sector recomendado'), EN()]),
      ('Diagnóstico de motores (mantenimiento predictivo con la FFT)', 'Se genera un motor al azar: sano, desbalanceado, desalineado o con falla de rodamiento. Su vibración con ruido se analiza con la FFT y los picos se muestran como múltiplos de la velocidad de giro (1×, 2×…). El estudiante elige el diagnóstico y recibe la explicación de la firma de cada falla y un puntaje.',
       [ST(), P('Generar un motor al azar con una condición oculta'), P('Vibración + ruido; FFT con ventana de Hann'),
        IO('Mostrar señal y espectro con picos 1×, 2×…'), IO('El estudiante elige el diagnóstico'),
        S('¿Es correcto?', 'Marcar la respuesta correcta', to=6, label='No', main='Sí'),
        P('Explicar la firma de la falla y actualizar el puntaje'), EN()]),
    ]),

  dict(id='tutor', n='Asesor y tutor', title='Asesor de métodos y tutor del curso',
    img='tutor.png', cap='Recomendación del asesor para el sistema cargado y el chat del tutor con preguntas sugeridas.',
    what='El asesor revisa el sistema cargado y recomienda qué método usar y por qué. El tutor responde al instante, sin clave ni cuenta: explica cada tema de la unidad, comenta el último resultado que obtuvo el estudiante y genera ejercicios nuevos con la solución oculta.',
    how=['Leer la recomendación (solución directa, condición, qué método conviene, si los iterativos convergen).',
         'Escribir una pregunta o tocar una sugerida: «Explícame el último resultado», «Ponme un ejercicio para practicar», «¿Para qué sirve la FFT en mi carrera?».'],
    calc=['Asesor: resuelve con Gauss, calcula κ, revisa simetría, ceros en la diagonal, dominancia diagonal y ρ(T) de Jacobi y Gauss-Seidel, y estima iteraciones con log(tol)/log(ρ).',
          'Tutor: busca el tema más parecido a la pregunta en una base de explicaciones del curso; si pide un ejercicio, genera un sistema 3×3 con solución entera o un problema de FFT con números nuevos.'],
    flow=[ST(), P('Asesor: det, κ, simetría, dominancia y ρ(T)'), IO('Mostrar la recomendación de método'),
          IO('El estudiante escribe o toca una pregunta'),
          S('¿Pide un ejercicio?', 'Generar un problema nuevo con solución oculta', to=7, main='No'),
          S('¿Pregunta por lo último que hizo?', 'Resumir su último resultado y explicar el tema', to=7, main='No'),
          P('Buscar el tema más parecido en la base de explicaciones'), IO('Escribir la respuesta en el chat'), EN()]),
]

esc = html.escape

def section_html(s, i):
    out = [f'<section class="sec" id="{s["id"]}">', f'<p class="kicker">Parte {i}. {esc(s["n"])}</p>', f'<h2>{esc(s["title"])}</h2>',
           f'<p class="lead">{esc(s["what"])}</p>']
    if s.get('img'):
        out.append(f'<figure class="shot"><img src="img/{s["img"]}" alt="{esc(s["cap"])}"><figcaption>{esc(s["cap"])}</figcaption></figure>')
    cols = []
    if s.get('how'):
        cols.append('<div><h3>Cómo se usa</h3><ol>' + ''.join(f'<li>{esc(x)}</li>' for x in s['how']) + '</ol></div>')
    if s.get('calc'):
        cols.append('<div><h3>Qué calcula exactamente</h3><ul>' + ''.join(f'<li>{esc(x)}</li>' for x in s['calc']) + '</ul></div>')
    if cols:
        out.append('<div class="cols">' + ''.join(cols) + '</div>')
    if s.get('io'):
        out.append('<table class="kv"><tbody>' + ''.join(f'<tr><th>{esc(k)}</th><td>{esc(v)}</td></tr>' for k, v in s['io']) + '</tbody></table>')
    if s.get('flow'):
        out.append(f'<figure class="flowfig"><figcaption><b>Flujograma.</b> {esc(s["n"])}: pasos y decisiones del programa.</figcaption>{chart(s["flow"], "Flujograma de " + s["n"])}</figure>')
    for (t, d, fl) in s.get('cases', []):
        out.append(f'<div class="case"><h3>{esc(t)}</h3><p>{esc(d)}</p><figure class="flowfig"><figcaption><b>Flujograma.</b> {esc(t)}.</figcaption>{chart(fl, "Flujograma de " + t)}</figure></div>')
    out.append('</section>')
    return '\n'.join(out)

legend = chart([ST('Inicio / fin'), P('Proceso o cálculo'), IO('Entrada o salida de datos'), D('Decisión', main='Sí')], 'Símbolos usados')

body = '\n'.join(section_html(s, i) for i, s in enumerate(SECTIONS))
nav = ''.join(f'<a href="#{s["id"]}">{esc(s["n"])}</a>' for s in SECTIONS)

tpl = open(os.path.join(os.path.dirname(__file__), 'template.html'), encoding='utf-8').read()
page = tpl.replace('{{NAV}}', nav).replace('{{BODY}}', body).replace('{{LEGEND}}', legend).replace('{{URL}}', URL).replace('{{REPO}}', REPO)
open(os.path.join(os.path.dirname(__file__), 'index.html'), 'w', encoding='utf-8').write(page)
print('ok', len(page))
