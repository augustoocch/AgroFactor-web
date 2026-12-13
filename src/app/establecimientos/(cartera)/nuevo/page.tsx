"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { puntoEnCuenca } from "@/lib/cuenca-salado";
import { revealVariants } from "@/lib/motion";
import { AvisoFueraDeCuenca } from "@/components/AvisoFueraDeCuenca";
import { ProvinciaPartidoSelect } from "@/components/ProvinciaPartidoSelect";
import type { Coordenada, Establecimiento } from "@/lib/types";

const schema = z.object({
  nombre: z.string().trim().min(2, "Ingresá el nombre del establecimiento"),
  partido: z.string().min(2, "Elegí un partido"),
  provincia: z.string().min(2, "Elegí una provincia"),
  tipoTenencia: z.enum(["PROPIO", "ARRENDADO", "MIXTO"]),
  perfilProductivo: z.enum(["AGRICOLA", "GANADERO", "TAMBO", "MIXTO"]),
});

type FormValues = z.infer<typeof schema>;

const PERFILES: { value: FormValues["perfilProductivo"]; label: string }[] = [
  { value: "AGRICOLA", label: "Agrícola" },
  { value: "GANADERO", label: "Ganadero" },
  { value: "TAMBO", label: "Tambo" },
  { value: "MIXTO", label: "Mixto" },
];

const TENENCIAS: FormValues["tipoTenencia"][] = ["PROPIO", "ARRENDADO", "MIXTO"];

/** `?tenencia=` solo se usa si es una tenencia conocida: viene de la URL y no es de fiar. */
function tenenciaInicial(valor: string | null): FormValues["tipoTenencia"] {
  return TENENCIAS.find((t) => t === valor) ?? "PROPIO";
}

export default function NuevoEstablecimientoPage() {
  return (
    <Suspense fallback={null}>
      <FormularioNuevoEstablecimiento />
    </Suspense>
  );
}

function FormularioNuevoEstablecimiento() {
  const router = useRouter();
  const tenencia = tenenciaInicial(useSearchParams().get("tenencia"));
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { tipoTenencia: tenencia, perfilProductivo: "MIXTO", partido: "", provincia: "" },
  });

  const perfilElegido = watch("perfilProductivo");
  const provinciaElegida = watch("provincia");
  const partidoElegido = watch("partido");

  // Misma consulta que usa Lotes para centrar el mapa. Si el partido no esta en el catalogo da 404
  // y simplemente no hay aviso.
  const { data: centroPartido = null } = useQuery({
    queryKey: ["centroide-partido", provinciaElegida, partidoElegido],
    queryFn: () =>
      api.get<Coordenada>(
        `/catalogo/centroide?provincia=${encodeURIComponent(provinciaElegida)}&partido=${encodeURIComponent(partidoElegido)}`,
      ),
    enabled: provinciaElegida.length > 1 && partidoElegido.length > 1,
    retry: false,
    staleTime: Infinity,
  });
  const fueraDeCuenca = centroPartido !== null && !puntoEnCuenca(centroPartido);

  const onSubmit = async (values: FormValues) => {
    setError(null);
    try {
      const establecimiento = await api.post<Establecimiento>("/establecimientos", values);
      router.push(`/establecimientos/${encodeURIComponent(establecimiento.id)}/lotes?alta=1`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo crear el establecimiento");
    }
  };

  return (
    <motion.div initial="hidden" animate="visible" variants={revealVariants} className="mx-auto max-w-lg space-y-8">
      <div>
        <p className="text-sm uppercase tracking-wide text-brand-600">Alta</p>
        <h1 className="font-display text-2xl font-medium text-ink-950">Nuevo establecimiento</h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5 rounded-2xl border border-paper-300 bg-paper-50 p-6">
        <div>
          <label className="block text-sm font-medium text-ink-800">Nombre</label>
          <input
            className="mt-1.5 w-full rounded-lg border border-paper-300 bg-paper-50 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
            {...register("nombre")}
          />
          {errors.nombre && <p className="mt-1 text-xs text-risk-alto">{errors.nombre.message}</p>}
        </div>

        <ProvinciaPartidoSelect
          provincia={provinciaElegida}
          partido={partidoElegido}
          errorProvincia={errors.provincia?.message}
          errorPartido={errors.partido?.message}
          onCambiarProvincia={(v) => setValue("provincia", v, { shouldValidate: true })}
          onCambiarPartido={(v) => setValue("partido", v, { shouldValidate: true })}
        />
        {fueraDeCuenca && <AvisoFueraDeCuenca />}

        <div>
          <label className="block text-sm font-medium text-ink-800">Tenencia</label>
          <select
            className="mt-1.5 w-full rounded-lg border border-paper-300 bg-paper-50 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
            {...register("tipoTenencia")}
          >
            <option value="PROPIO">Propio</option>
            <option value="ARRENDADO">Arrendado</option>
            <option value="MIXTO">Mixto</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-ink-800">Perfil productivo</label>
          <p className="mt-0.5 text-xs text-ink-600">Cambia qué se protege primero en el plan</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {PERFILES.map((p) => (
              <label
                key={p.value}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-center text-sm transition-colors ${
                  perfilElegido === p.value
                    ? "border-brand-500 bg-brand-100/50 font-medium text-brand-700"
                    : "border-paper-300 text-ink-700 hover:border-paper-200"
                }`}
              >
                <input type="radio" value={p.value} className="sr-only" {...register("perfilProductivo")} />
                {p.label}
              </label>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-risk-alto">{error}</p>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-full bg-brand-700 px-4 py-2.5 text-sm font-medium text-paper-50 shadow-sm transition-colors hover:bg-brand-600 disabled:opacity-50"
        >
          Crear
        </button>
      </form>
    </motion.div>
  );
}
