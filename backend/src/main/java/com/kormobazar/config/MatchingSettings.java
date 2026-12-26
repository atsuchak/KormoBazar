package com.kormobazar.config;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.bind.PropertySourcesPlaceholdersResolver;
import org.springframework.boot.context.properties.source.ConfigurationPropertySource;
import org.springframework.boot.context.properties.source.ConfigurationPropertySources;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * {@link MatchingProperties} with the values an admin has changed. Always ask {@link #get} again, a change counts at once.
 * shortcut: kept in the memory of this server, reload it on the others when there is more than one backend instance.
 */
@Component
public class MatchingSettings {

    private static final String PREFIX = "app.matching";

    private final JdbcTemplate jdbcTemplate;
    private final Environment environment;
    private volatile MatchingProperties current;

    public MatchingSettings(JdbcTemplate jdbcTemplate, Environment environment) {
        this.jdbcTemplate = jdbcTemplate;
        this.environment = environment;
        reload();
    }

    public MatchingProperties get() {
        return current;
    }

    /** Call it after a change is committed. */
    public final void reload() {
        Map<String, Object> changed = new HashMap<>();
        jdbcTemplate.query("SELECT name, value FROM app_settings",
                rs -> { changed.put(rs.getString("name"), rs.getInt("value")); });
        current = bind(environment, changed);
    }

    /** @param changed by the name in the properties file without the prefix, wins over that file */
    public static MatchingProperties bind(Environment environment, Map<String, ?> changed) {
        Map<String, Object> named = new HashMap<>();
        changed.forEach((name, value) -> named.put(PREFIX + "." + name, value));
        List<ConfigurationPropertySource> sources = new ArrayList<>();
        sources.add(new MapConfigurationPropertySource(named));
        ConfigurationPropertySources.get(environment).forEach(sources::add);
        return new Binder(sources, new PropertySourcesPlaceholdersResolver(environment))
                .bind(PREFIX, MatchingProperties.class).get();
    }
}
