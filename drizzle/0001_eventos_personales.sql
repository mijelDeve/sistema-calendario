CREATE TABLE "eventos_personales" (
	"id" uuid PRIMARY KEY NOT NULL,
	"titulo" text NOT NULL,
	"dia" date NOT NULL,
	"minutos" integer,
	"duracion" integer NOT NULL,
	"zona_horaria" text NOT NULL,
	"lugar" text,
	"notas" text,
	"color" text,
	"repeticion" jsonb,
	"excluidas" date[] DEFAULT '{}' NOT NULL,
	"ultimo_dia" date,
	"creado_en" timestamp with time zone NOT NULL,
	"modificado_en" timestamp with time zone NOT NULL,
	CONSTRAINT "eventos_personales_titulo_check" CHECK (btrim("eventos_personales"."titulo") <> ''),
	CONSTRAINT "eventos_personales_minutos_check" CHECK ("eventos_personales"."minutos" between 0 and 1439),
	CONSTRAINT "eventos_personales_duracion_check" CHECK ("eventos_personales"."duracion" > 0)
);
--> statement-breakpoint
CREATE INDEX "eventos_personales_dias_idx" ON "eventos_personales" USING btree ("dia","ultimo_dia");