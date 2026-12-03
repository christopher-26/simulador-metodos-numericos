# Simulador de Sistemas Lineales y Fourier

Simulador web interactivo para la **Unidad 4 de Métodos Numéricos** (Universidad Continental, 2026):
*Resolución y análisis: sistemas lineales y transformadas*.
Docente: **Ms. Jeanett Chipana Soto**.

Funciona en computadora y en celular, sin instalar nada: todos los cálculos se hacen en el navegador.

## Módulos

| Eje temático del sílabo | Módulo | Qué se puede hacer |
|---|---|---|
| Sistemas lineales: Gauss y LU; condición numérica | Eliminación de Gauss | Paso a paso animado con y sin pivoteo parcial; rectas (2×2) y planos en 3D (3×3) |
| | Factorización LU | PA = LU con pivoteo, sustituciones, reutilización para muchos vectores b |
| | Condición numérica | κ∞, κ₂, cifras perdidas y experimento de perturbaciones con su cota teórica |
| Sistemas iterativos: Jacobi, Gauss-Seidel; convergencia | Jacobi y Gauss-Seidel | Jacobi, Gauss-Seidel y SOR; dominancia diagonal, radio espectral, ω óptimo, recorrido 2D/3D |
| Transformada de Fourier, DFT y FFT; análisis espectral | DFT, FFT y espectro | Señales por senos o f(t) propia, ruido, aliasing, filtros con IFFT, DFT vs FFT, espectrograma 3D |
| | Series y epiciclos | Series de Fourier (Gibbs) con coeficientes por Simpson; dibujo reconstruido con epiciclos |
| | Espectro en vivo | FFT en tiempo real del micrófono o de un tono de prueba, con detector de nota |
| Aplicación | Casos reales | Placa térmica (Laplace), circuito de mallas, modelo de Leontief, diagnóstico de motores |
| | Asesor y tutor IA | Recomendación de método por reglas y tutor con Claude (con la clave API del usuario) |

Las ecuaciones se pueden escribir como texto (`2x + 3y - z = 5`), como tabla o pegadas desde Excel.

## Ejecutar localmente

```bash
python -m http.server 8000
# abrir http://localhost:8000
```

Pruebas del núcleo numérico:

```bash
node --test tests/numeric.test.mjs
```

## Bibliografía

- Chapra, S. C. y Canale, R. P. (2023). *Métodos numéricos para ingenieros* (8.ª ed.). McGraw-Hill.
- Arévalo, D., Bernal, M. Á. y Posada, J. A. (2021). *Métodos numéricos con Python*. Politécnico Grancolombiano.
