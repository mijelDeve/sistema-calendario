CREATE TABLE "eventos_copiados" (
	"origen" text NOT NULL,
	"id" text NOT NULL,
	"primer_dia" date,
	"ultimo_dia" date,
	"datos" jsonb NOT NULL,
	CONSTRAINT "eventos_copiados_origen_id_pk" PRIMARY KEY("origen","id"),
	CONSTRAINT "eventos_copiados_origen_check" CHECK ("eventos_copiados"."origen" <> 'calendario'),
	CONSTRAINT "eventos_copiados_dias_check" CHECK (("eventos_copiados"."primer_dia" is null) = ("eventos_copiados"."ultimo_dia" is null))
);
--> statement-breakpoint
CREATE TABLE "fuentes" (
	"origen" text PRIMARY KEY NOT NULL,
	"actualizada_en" timestamp with time zone,
	"fallo" text,
	"omitidos" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX "eventos_copiados_dias_idx" ON "eventos_copiados" USING btree ("primer_dia","ultimo_dia");