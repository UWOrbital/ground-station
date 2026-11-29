-- Schema dump of the ground-station database (pg_dump --schema-only).
-- Source of truth for sqlc code generation. Generated from the Alembic migrations;
-- Regenerate with: ./state-manager/sync-schema.sh


CREATE SCHEMA aro_users;

CREATE SCHEMA logs;

CREATE SCHEMA main;

CREATE SCHEMA mcc_users;

CREATE SCHEMA transactional;

CREATE TYPE public.arorequeststatus AS ENUM (
    'PENDING',
    'SCHEDULED',
    'TAKEN',
    'CANCELLED',
    'FAILED',
    'COMPLETED'
);

CREATE TYPE public.commandstatus AS ENUM (
    'PENDING',
    'SCHEDULED',
    'ONGOING',
    'CANCELLED',
    'FAILED',
    'COMPLETED'
);

CREATE TYPE public.mainpackettype AS ENUM (
    'UPLINK',
    'DOWNLINK'
);

CREATE TYPE public.mccadminrequeststatus AS ENUM (
    'NOT_REQUESTED',
    'PENDING',
    'APPROVED',
    'REJECTED'
);

CREATE TYPE public.orbitelementsource AS ENUM (
    'CELESTRAK',
    'MANUAL'
);

CREATE TYPE public.sessionsource AS ENUM (
    'PREDICTED',
    'MANUAL'
);

CREATE TYPE public.sessionstatus AS ENUM (
    'PENDING',
    'SCHEDULED',
    'ONGOING',
    'COMPLETED'
);

CREATE TABLE aro_users.auth_tokens (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_on timestamp with time zone NOT NULL,
    expiry timestamp with time zone NOT NULL,
    family_id uuid NOT NULL,
    token_hash character varying NOT NULL,
    rotated_at timestamp with time zone,
    revoked_at timestamp with time zone
);

CREATE TABLE aro_users.callsigns (
    call_sign character varying(6) NOT NULL,
    first_name character varying(255),
    last_name character varying(255),
    personal_address character varying(255),
    personal_city character varying(255),
    personal_province character varying(255),
    personal_postal_code character varying(255),
    qual_level_a boolean NOT NULL,
    qual_level_b boolean NOT NULL,
    qual_level_c boolean NOT NULL,
    qual_level_d boolean NOT NULL,
    qual_level_e boolean NOT NULL,
    club_name character varying(255),
    second_club_name character varying(255),
    club_address character varying(255),
    club_city character varying(255),
    club_province character varying(255),
    club_postal_code character varying(255)
);

CREATE TABLE aro_users.user_login (
    id uuid NOT NULL,
    email character varying(255) NOT NULL,
    password character varying(128) NOT NULL,
    created_on timestamp with time zone NOT NULL,
    user_id uuid NOT NULL
);

CREATE TABLE aro_users.users_data (
    id uuid NOT NULL,
    call_sign character varying(6),
    email character varying(255) NOT NULL,
    first_name character varying(255) NOT NULL,
    last_name character varying(255),
    phone_number character varying,
    is_callsign_verified boolean NOT NULL,
    is_active boolean NOT NULL,
    is_superuser boolean NOT NULL,
    is_verified boolean DEFAULT false NOT NULL
);

CREATE TABLE logs.api (
    id uuid NOT NULL,
    "time" timestamp with time zone NOT NULL,
    priority character varying(255) NOT NULL,
    message character varying NOT NULL,
    module character varying(255),
    function character varying(255),
    line integer,
    extra json
);

CREATE TABLE main.commands (
    id integer NOT NULL,
    name character varying NOT NULL,
    params character varying,
    format character varying,
    data_size integer NOT NULL,
    total_size integer NOT NULL,
    priority integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_main_commands_data_size_ge_0 CHECK ((data_size >= 0))
);

CREATE SEQUENCE main.commands_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE main.commands_id_seq OWNED BY main.commands.id;

CREATE TABLE main.telemetry (
    id integer NOT NULL,
    name character varying NOT NULL,
    format character varying,
    data_size integer NOT NULL,
    total_size integer NOT NULL
);

CREATE SEQUENCE main.telemetry_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE main.telemetry_id_seq OWNED BY main.telemetry.id;

CREATE TABLE mcc_users.users_data (
    id uuid NOT NULL,
    email character varying(255) NOT NULL,
    first_name character varying(255),
    last_name character varying(255),
    phone_number character varying,
    admin_request_status public.mccadminrequeststatus DEFAULT 'NOT_REQUESTED'::public.mccadminrequeststatus NOT NULL
);

CREATE TABLE public.alembic_version (
    version_num character varying(32) NOT NULL
);

CREATE TABLE transactional.aro_requests (
    id uuid NOT NULL,
    aro_id uuid NOT NULL,
    latitude numeric(5,3) NOT NULL,
    longitude numeric(6,3) NOT NULL,
    created_on timestamp with time zone NOT NULL,
    request_sent_to_obc_on timestamp with time zone,
    pic_taken_on timestamp with time zone,
    pic_transmitted_on timestamp with time zone,
    packet_id uuid,
    status public.arorequeststatus NOT NULL,
    delete_deadline timestamp with time zone
);

CREATE TABLE transactional.commands (
    id uuid NOT NULL,
    status public.commandstatus NOT NULL,
    type_ integer NOT NULL,
    params character varying,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    user_id uuid,
    packet_id uuid,
    sequence_index integer,
    session_id uuid NOT NULL,
    response character varying
);

CREATE TABLE transactional.images (
    id uuid NOT NULL,
    data character varying NOT NULL,
    packet_id uuid,
    aro_id uuid
);

CREATE TABLE transactional.orbit_elements (
    id uuid NOT NULL,
    norad_cat_id integer NOT NULL,
    epoch timestamp with time zone NOT NULL,
    omm jsonb NOT NULL,
    source public.orbitelementsource NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE transactional.packets (
    id uuid NOT NULL,
    session_id uuid NOT NULL,
    raw_data bytea NOT NULL,
    type_ public.mainpackettype NOT NULL,
    payload_data bytea NOT NULL,
    created_on timestamp with time zone NOT NULL,
    "offset" integer NOT NULL,
    subtype character varying
);

CREATE TABLE transactional.sessions (
    id uuid NOT NULL,
    start_time timestamp with time zone NOT NULL,
    end_time timestamp with time zone NOT NULL,
    status public.sessionstatus NOT NULL,
    source public.sessionsource DEFAULT 'MANUAL'::public.sessionsource NOT NULL,
    rise_time timestamp with time zone,
    peak_time timestamp with time zone,
    set_time timestamp with time zone,
    min_elevation_deg double precision,
    max_elevation_deg double precision,
    rise_azimuth_deg double precision,
    set_azimuth_deg double precision,
    orbit_element_id uuid,
    orphaned_at timestamp with time zone,
    CONSTRAINT ck_sessions_azimuth_range CHECK (((rise_azimuth_deg >= (0)::double precision) AND (rise_azimuth_deg < (360)::double precision) AND (set_azimuth_deg >= (0)::double precision) AND (set_azimuth_deg < (360)::double precision))),
    CONSTRAINT ck_sessions_max_elevation_range CHECK (((max_elevation_deg >= (0)::double precision) AND (max_elevation_deg <= (90)::double precision))),
    CONSTRAINT ck_sessions_min_elevation_range CHECK (((min_elevation_deg >= (0)::double precision) AND (min_elevation_deg <= (90)::double precision))),
    CONSTRAINT ck_sessions_padding_outside_pass CHECK (((start_time <= rise_time) AND (set_time <= end_time))),
    CONSTRAINT ck_sessions_pass_order CHECK (((rise_time < peak_time) AND (peak_time < set_time))),
    CONSTRAINT ck_sessions_peak_above_cutoff CHECK ((max_elevation_deg > min_elevation_deg)),
    CONSTRAINT ck_sessions_predicted_fields CHECK (((source <> 'PREDICTED'::public.sessionsource) OR ((rise_time IS NOT NULL) AND (peak_time IS NOT NULL) AND (set_time IS NOT NULL) AND (min_elevation_deg IS NOT NULL) AND (max_elevation_deg IS NOT NULL) AND (rise_azimuth_deg IS NOT NULL) AND (set_azimuth_deg IS NOT NULL) AND (orbit_element_id IS NOT NULL)))),
    CONSTRAINT ck_sessions_start_before_end CHECK ((start_time < end_time))
);

CREATE TABLE transactional.telemetry (
    id uuid NOT NULL,
    type_ integer NOT NULL,
    value character varying,
    packet_id uuid,
    sequence_index integer,
    "timestamp" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY main.commands ALTER COLUMN id SET DEFAULT nextval('main.commands_id_seq'::regclass);

ALTER TABLE ONLY main.telemetry ALTER COLUMN id SET DEFAULT nextval('main.telemetry_id_seq'::regclass);

ALTER TABLE ONLY aro_users.auth_tokens
    ADD CONSTRAINT auth_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY aro_users.callsigns
    ADD CONSTRAINT callsigns_pkey PRIMARY KEY (call_sign);

ALTER TABLE ONLY aro_users.user_login
    ADD CONSTRAINT user_login_email_key UNIQUE (email);

ALTER TABLE ONLY aro_users.user_login
    ADD CONSTRAINT user_login_pkey PRIMARY KEY (id);

ALTER TABLE ONLY aro_users.user_login
    ADD CONSTRAINT user_login_user_id_key UNIQUE (user_id);

ALTER TABLE ONLY aro_users.users_data
    ADD CONSTRAINT users_data_email_key UNIQUE (email);

ALTER TABLE ONLY aro_users.users_data
    ADD CONSTRAINT users_data_pkey PRIMARY KEY (id);

ALTER TABLE ONLY logs.api
    ADD CONSTRAINT api_pkey PRIMARY KEY (id);

ALTER TABLE ONLY main.commands
    ADD CONSTRAINT commands_pkey PRIMARY KEY (id);

ALTER TABLE ONLY main.telemetry
    ADD CONSTRAINT telemetry_pkey PRIMARY KEY (id);

ALTER TABLE ONLY mcc_users.users_data
    ADD CONSTRAINT users_data_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);

ALTER TABLE ONLY transactional.aro_requests
    ADD CONSTRAINT aro_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY transactional.commands
    ADD CONSTRAINT commands_pkey PRIMARY KEY (id);

ALTER TABLE ONLY transactional.sessions
    ADD CONSTRAINT comms_session_pkey PRIMARY KEY (id);

ALTER TABLE ONLY transactional.images
    ADD CONSTRAINT images_pkey PRIMARY KEY (id);

ALTER TABLE ONLY transactional.orbit_elements
    ADD CONSTRAINT orbit_elements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY transactional.packets
    ADD CONSTRAINT packet_pkey PRIMARY KEY (id);

ALTER TABLE ONLY transactional.telemetry
    ADD CONSTRAINT telemetry_pkey PRIMARY KEY (id);

ALTER TABLE ONLY transactional.orbit_elements
    ADD CONSTRAINT uq_orbit_elements_norad_cat_id_epoch UNIQUE (norad_cat_id, epoch);

CREATE INDEX ix_aro_users_auth_tokens_family_id ON aro_users.auth_tokens USING btree (family_id);

CREATE INDEX ix_aro_users_auth_tokens_id ON aro_users.auth_tokens USING btree (id);

CREATE UNIQUE INDEX ix_aro_users_auth_tokens_token_hash ON aro_users.auth_tokens USING btree (token_hash);

CREATE INDEX ix_aro_users_user_login_id ON aro_users.user_login USING btree (id);

CREATE INDEX ix_aro_users_users_data_id ON aro_users.users_data USING btree (id);

CREATE INDEX ix_logs_api_time ON logs.api USING btree ("time");

CREATE INDEX ix_main_commands_id ON main.commands USING btree (id);

CREATE INDEX ix_main_telemetry_id ON main.telemetry USING btree (id);

CREATE INDEX ix_mcc_users_users_data_id ON mcc_users.users_data USING btree (id);

CREATE INDEX ix_transactional_aro_requests_id ON transactional.aro_requests USING btree (id);

CREATE INDEX ix_transactional_commands_id ON transactional.commands USING btree (id);

CREATE INDEX ix_transactional_images_id ON transactional.images USING btree (id);

CREATE INDEX ix_transactional_packets_id ON transactional.packets USING btree (id);

CREATE INDEX ix_transactional_sessions_end_time ON transactional.sessions USING btree (end_time);

CREATE INDEX ix_transactional_sessions_id ON transactional.sessions USING btree (id);

CREATE INDEX ix_transactional_sessions_start_time ON transactional.sessions USING btree (start_time);

CREATE INDEX ix_transactional_telemetry_id ON transactional.telemetry USING btree (id);

ALTER TABLE ONLY aro_users.auth_tokens
    ADD CONSTRAINT auth_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES aro_users.users_data(id);

ALTER TABLE ONLY aro_users.user_login
    ADD CONSTRAINT user_login_user_id_fkey FOREIGN KEY (user_id) REFERENCES aro_users.users_data(id);

ALTER TABLE ONLY transactional.aro_requests
    ADD CONSTRAINT aro_requests_aro_id_fkey FOREIGN KEY (aro_id) REFERENCES aro_users.users_data(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY transactional.aro_requests
    ADD CONSTRAINT aro_requests_packet_id_fkey FOREIGN KEY (packet_id) REFERENCES transactional.packets(id) ON DELETE CASCADE;

ALTER TABLE ONLY transactional.commands
    ADD CONSTRAINT commands_packet_id_fkey FOREIGN KEY (packet_id) REFERENCES transactional.packets(id) ON DELETE SET NULL;

ALTER TABLE ONLY transactional.commands
    ADD CONSTRAINT commands_session_id_fkey FOREIGN KEY (session_id) REFERENCES transactional.sessions(id) ON DELETE CASCADE;

ALTER TABLE ONLY transactional.commands
    ADD CONSTRAINT commands_type__fkey FOREIGN KEY (type_) REFERENCES main.commands(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY transactional.commands
    ADD CONSTRAINT commands_user_id_fkey FOREIGN KEY (user_id) REFERENCES mcc_users.users_data(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY transactional.images
    ADD CONSTRAINT images_aro_id_fkey FOREIGN KEY (aro_id) REFERENCES transactional.aro_requests(id) ON DELETE SET NULL;

ALTER TABLE ONLY transactional.images
    ADD CONSTRAINT images_packet_id_fkey FOREIGN KEY (packet_id) REFERENCES transactional.packets(id) ON DELETE SET NULL;

ALTER TABLE ONLY transactional.packets
    ADD CONSTRAINT packet_session_id_fkey FOREIGN KEY (session_id) REFERENCES transactional.sessions(id) ON DELETE CASCADE;

ALTER TABLE ONLY transactional.sessions
    ADD CONSTRAINT sessions_orbit_element_id_fkey FOREIGN KEY (orbit_element_id) REFERENCES transactional.orbit_elements(id) ON DELETE RESTRICT;

ALTER TABLE ONLY transactional.telemetry
    ADD CONSTRAINT telemetry_packet_id_fkey FOREIGN KEY (packet_id) REFERENCES transactional.packets(id) ON DELETE SET NULL;

ALTER TABLE ONLY transactional.telemetry
    ADD CONSTRAINT telemetry_type__fkey FOREIGN KEY (type_) REFERENCES main.telemetry(id) ON UPDATE CASCADE ON DELETE CASCADE;

