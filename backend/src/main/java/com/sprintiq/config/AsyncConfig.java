package com.sprintiq.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Emails are sent off-thread so response time doesn't reveal whether an account exists. */
@Configuration
@EnableAsync
public class AsyncConfig {}
