package com.sprintiq.startup;

import com.sprintiq.entity.Project;
import com.sprintiq.entity.User;
import com.sprintiq.repository.UserRepository;
import java.util.List;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

/**
 * One-time, idempotent upgrade of data written by the previous auth implementation:
 *   users.name -> fullName, users.password -> passwordHash, users.status -> accountStatus,
 *   legacy users are marked emailVerified (they pre-date verification),
 *   legacy projects get ownerId/memberIds from ownerEmail.
 * Also installs a (moderate) JSON-schema validator on the users collection.
 */
@Component
@Order(1)
@ConditionalOnProperty(name = "app.startup-tasks.enabled", havingValue = "true", matchIfMissing = true)
public class DataMigrationRunner implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataMigrationRunner.class);
    private final MongoTemplate mongo;
    private final UserRepository users;

    public DataMigrationRunner(MongoTemplate mongo, UserRepository users) {
        this.mongo = mongo;
        this.users = users;
    }

    @Override
    public void run(ApplicationArguments args) {
        rename("name", "fullName");
        rename("password", "passwordHash");
        rename("status", "accountStatus");
        long verified = mongo.updateMulti(Query.query(Criteria.where("emailVerified").exists(false)),
                new Update().set("emailVerified", true), "users").getModifiedCount();
        mongo.updateMulti(Query.query(Criteria.where("accountStatus").exists(false)), new Update().set("accountStatus", "ACTIVE"), "users");
        mongo.updateMulti(Query.query(Criteria.where("authProviders").exists(false)), new Update().set("authProviders", List.of("LOCAL")), "users");
        mongo.updateMulti(Query.query(Criteria.where("failedLoginAttempts").exists(false)), new Update().set("failedLoginAttempts", 0), "users");
        if (verified > 0) log.info("Migrated {} legacy user(s): marked as email-verified.", verified);

        for (Project p : mongo.find(Query.query(Criteria.where("ownerId").exists(false).and("ownerEmail").ne(null)), Project.class)) {
            users.findByEmail(p.getOwnerEmail().toLowerCase().trim()).ifPresent((User u) -> {
                p.setOwnerId(u.getId());
                p.setMemberIds(new java.util.ArrayList<>(List.of(u.getId())));
                mongo.save(p);
            });
        }
        installUserValidator();
    }

    private void rename(String from, String to) {
        mongo.updateMulti(Query.query(Criteria.where(from).exists(true).and(to).exists(false)), new Update().rename(from, to), "users");
    }

    private void installUserValidator() {
        try {
            Document schema = Document.parse("""
                {"$jsonSchema": {"bsonType":"object","required":["email","passwordHash","role","accountStatus"],
                 "properties": {
                   "email": {"bsonType":"string","minLength":3,"maxLength":254},
                   "passwordHash": {"bsonType":"string","minLength":20},
                   "role": {"enum":["ADMIN","PRODUCT_OWNER","SCRUM_MASTER","DEVELOPER","TESTER"]},
                   "accountStatus": {"enum":["ACTIVE","DISABLED"]},
                   "emailVerified": {"bsonType":"bool"}}}}""");
            if (!mongo.collectionExists("users")) mongo.createCollection("users");
            mongo.getDb().runCommand(new Document("collMod", "users").append("validator", schema)
                    .append("validationLevel", "moderate").append("validationAction", "error"));
        } catch (Exception e) {
            log.warn("Could not install MongoDB validator on 'users' ({}). Application-level validation still applies.", e.getClass().getSimpleName());
        }
    }
}
